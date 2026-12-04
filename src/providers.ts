/**
 * Angular integration for Exponential: the client as a provider, queries that run once on the server and hydrate in
 * the browser, and the purge tags of a server-rendered page.
 *
 *   // app.config.ts
 *   import { provideExponential } from '@exponentialcms/angular';
 *   export const appConfig: ApplicationConfig = {
 *     providers: [provideExponential({ url: 'https://www.example.com', siteaccess: 'site' })],
 *   };
 *
 *   // a component (standalone, signals)
 *   export class ArticleComponent {
 *     private readonly query = injectExponentialQuery();
 *     readonly article = signal<Article | undefined>(undefined);
 *     constructor() {
 *       this.query<{ node: Article }>(ARTICLE, { id: 312 }).then((data) => this.article.set(data.node));
 *     }
 *   }
 *
 * On the server, each answer is kept in TransferState (so the browser hydrates without asking again) and its purge
 * tags are added to the page's response (RESPONSE_INIT of Angular SSR, header Cache-Tag). In the browser, an answer the
 * server left in TransferState is used once and removed; any later call asks the site.
 */

import {
  ApplicationRef,
  InjectionToken,
  PLATFORM_ID,
  PendingTasks,
  RESPONSE_INIT,
  TransferState,
  inject,
  makeEnvironmentProviders,
  makeStateKey,
  type EnvironmentProviders,
  type StateKey,
} from '@angular/core';
import { createClient, type ClientOptions, type ExponentialClient, type TypedDocument } from '@exponentialcms/client';

/** The client of the application. */
export const EXPONENTIAL_CLIENT = new InjectionToken<ExponentialClient>('ExponentialClient');

export interface ExponentialAngularOptions {
  /** The header the purge tags of a server-rendered page go to (default Cache-Tag; Surrogate-Key joins with spaces). */
  cacheTagHeader?: string;
  /** The most tags a page names; with more, only ez-all (which every change purges). Default 500. */
  maxCacheTags?: number;
  /** Keep answers in TransferState for the browser (default true). */
  transferState?: boolean;
}

/** The options of the integration. */
export const EXPONENTIAL_OPTIONS = new InjectionToken<Required<ExponentialAngularOptions>>('ExponentialOptions', {
  providedIn: 'root',
  factory: () => ({ cacheTagHeader: 'Cache-Tag', maxCacheTags: 500, transferState: true }),
});

/**
 * Provides the client: a client, the options of createClient(), or a factory (which may inject, for example the
 * siteaccess from a configuration token).
 */
export function provideExponential(
  client: ExponentialClient | ClientOptions | (() => ExponentialClient),
  options: ExponentialAngularOptions = {},
): EnvironmentProviders {
  const clientProvider =
    typeof client === 'function'
      ? { provide: EXPONENTIAL_CLIENT, useFactory: client }
      : isClient(client)
        ? { provide: EXPONENTIAL_CLIENT, useValue: client }
        : { provide: EXPONENTIAL_CLIENT, useFactory: () => createClient(client) };
  return makeEnvironmentProviders([
    clientProvider,
    {
      provide: EXPONENTIAL_OPTIONS,
      useValue: {
        cacheTagHeader: options.cacheTagHeader ?? 'Cache-Tag',
        maxCacheTags: Math.max(1, options.maxCacheTags ?? 500),
        transferState: options.transferState ?? true,
      },
    },
  ]);
}

function isClient(value: unknown): value is ExponentialClient {
  return typeof (value as { execute?: unknown }).execute === 'function' && typeof (value as { request?: unknown }).request === 'function';
}

/** The client; in an injection context (a constructor, a field initializer, a factory). */
export function injectExponential(): ExponentialClient {
  return inject(EXPONENTIAL_CLIENT);
}

/** A stable key of a query and its variables (the object keys sorted at every level). */
export function queryKey(document: TypedDocument<unknown, never> | string, variables?: Record<string, unknown>): string {
  const text = typeof document === 'string' ? document : String((document as { toString(): string }).toString());
  const stable = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(stable)
      : value !== null && typeof value === 'object'
        ? Object.fromEntries(Object.keys(value as object).sort().map((k) => [k, stable((value as Record<string, unknown>)[k])]))
        : value;
  return `exp:${hash(text)}:${hash(JSON.stringify(stable(variables ?? {})))}`;
}

/** 53 bits of a string as base 36 (cyrb53): enough to tell the queries of one page apart. */
function hash(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export type ExponentialQuery = <TData = unknown, TVariables extends Record<string, unknown> = Record<string, unknown>>(
  document: TypedDocument<TData, TVariables> | string,
  variables?: TVariables,
) => Promise<TData>;

/**
 * A query function bound to the injection context it was made in: answers from TransferState in the browser, kept in
 * it on the server with the page's purge tags.
 */
export function injectExponentialQuery(): ExponentialQuery {
  const client = inject(EXPONENTIAL_CLIENT);
  const options = inject(EXPONENTIAL_OPTIONS);
  const state = inject(TransferState, { optional: true });
  const server = inject(PLATFORM_ID, { optional: true }) === 'server';
  const responseInit = server ? inject(RESPONSE_INIT, { optional: true }) : null;
  // the fetch of the client is not tracked by Angular: without a pending task a zoneless server render would not wait
  const pending = inject(PendingTasks, { optional: true });
  const appRef = server ? null : inject(ApplicationRef, { optional: true });
  return async <TData, TVariables extends Record<string, unknown>>(document: TypedDocument<TData, TVariables> | string, variables?: TVariables) => {
    const key = makeStateKey<TData>(queryKey(document as TypedDocument<unknown, never> | string, variables));
    if (!server && state && options.transferState && state.hasKey(key)) {
      const kept = state.get(key, undefined as TData);
      forgetWhenStable(state, appRef, key);
      return kept;
    }
    const done = pending ? pending.add() : null;
    try {
      const result = await client.execute<TData, TVariables>(document, variables);
      if (server) {
        if (state && options.transferState) state.set(key, result.data);
        if (responseInit) writeTags(responseInit, options, new Set(result.cacheTags));
      }
      return result.data;
    } finally {
      done?.();
    }
  };
}

/**
 * The value a server left in TransferState for a query, read at once (no Promise): what a signal starts with, so the
 * first change detection in the browser already has the data and hydration keeps the server's DOM. Undefined when
 * there is none (then run the query).
 */
export function injectTransferredAnswer<TData = unknown>(document: TypedDocument<TData, never> | string, variables?: Record<string, unknown>): TData | undefined {
  const state = inject(TransferState, { optional: true });
  const options = inject(EXPONENTIAL_OPTIONS);
  if (!state || !options.transferState || inject(PLATFORM_ID, { optional: true }) === 'server') return undefined;
  const key = makeStateKey<TData>(queryKey(document as TypedDocument<unknown, never> | string, variables));
  if (!state.hasKey(key)) return undefined;
  forgetWhenStable(state, inject(ApplicationRef, { optional: true }), key);
  return state.get(key, undefined as TData);
}

/** Answers of the server are kept until the application is stable, so every component of the first render finds them. */
function forgetWhenStable(state: TransferState, appRef: ApplicationRef | null, key: StateKey<unknown>): void {
  if (!appRef) {
    state.remove(key);
    return;
  }
  void appRef.whenStable().then(() => state.remove(key));
}

/** The responses whose tags went over the limit: they stay at ez-all, whatever later answers add. */
const overflowed = new WeakSet<ResponseInit>();

function writeTags(init: ResponseInit, options: Required<ExponentialAngularOptions>, tags: Set<string>): void {
  if (tags.size === 0 || overflowed.has(init)) return;
  const header = options.cacheTagHeader;
  const separator = header.toLowerCase() === 'surrogate-key' ? ' ' : ',';
  const headers = init.headers instanceof Headers ? init.headers : new Headers(init.headers);
  init.headers = headers;
  const all = new Set([...(headers.get(header)?.split(/[\s,]+/).filter(Boolean) ?? []), ...tags]);
  if (all.size > options.maxCacheTags) {
    overflowed.add(init);
    headers.set(header, 'ez-all');
    return;
  }
  headers.set(header, [...all].join(separator));
}
