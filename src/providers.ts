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

/**
 * The injection token of the application's `ExponentialClient`. `provideExponential()` provides it; inject it with
 * `injectExponential()` or `inject(EXPONENTIAL_CLIENT)`. Provide it yourself only for a client made elsewhere (a
 * test, a second siteaccess in a child injector).
 *
 * @example
 * ```ts
 * import { Injector, createEnvironmentInjector, inject, runInInjectionContext, type EnvironmentInjector } from '@angular/core';
 * import { createClient } from '@exponentialcms/client';
 * import { EXPONENTIAL_CLIENT } from '@exponentialcms/angular';
 *
 * const german = createClient({ url: 'https://www.example.com', siteaccess: 'ger' });
 * const child = createEnvironmentInjector([{ provide: EXPONENTIAL_CLIENT, useValue: german }], Injector.NULL as unknown as EnvironmentInjector);
 * runInInjectionContext(child, () => inject(EXPONENTIAL_CLIENT)) === german; // true
 * ```
 */
export const EXPONENTIAL_CLIENT = new InjectionToken<ExponentialClient>('ExponentialClient');

/**
 * The options of the integration, the second argument of `provideExponential()`. Every option is optional; the
 * defaults are `Cache-Tag`, 500 and `true`.
 *
 * @example
 * ```ts
 * import { provideExponential, type ExponentialAngularOptions } from '@exponentialcms/angular';
 *
 * const options: ExponentialAngularOptions = {
 *   cacheTagHeader: 'Surrogate-Key', // Fastly: tags joined with spaces
 *   maxCacheTags: 300,               // above it the page names only ez-all
 *   transferState: true,             // hand server answers to the browser
 * };
 * const providers = provideExponential({ url: 'https://www.example.com', siteaccess: 'site' }, options);
 * ```
 */
export interface ExponentialAngularOptions {
  /** The header the purge tags of a server-rendered page go to (default Cache-Tag; Surrogate-Key joins with spaces). */
  cacheTagHeader?: string;
  /** The most tags a page names; with more, only ez-all (which every change purges). Default 500. */
  maxCacheTags?: number;
  /** Keep answers in TransferState for the browser (default true). */
  transferState?: boolean;
}

/**
 * The injection token of the resolved options (every field set). Provided in root with the defaults
 * `{ cacheTagHeader: 'Cache-Tag', maxCacheTags: 500, transferState: true }`; `provideExponential()` replaces them with
 * the options you pass. Read it to know what the integration does, for example in a component that writes headers of
 * its own.
 *
 * @example
 * ```ts
 * import { inject, runInInjectionContext } from '@angular/core';
 * import { EXPONENTIAL_OPTIONS } from '@exponentialcms/angular';
 *
 * const options = runInInjectionContext(injector, () => inject(EXPONENTIAL_OPTIONS));
 * console.log(options.cacheTagHeader, options.maxCacheTags, options.transferState);
 * ```
 */
export const EXPONENTIAL_OPTIONS = new InjectionToken<Required<ExponentialAngularOptions>>('ExponentialOptions', {
  providedIn: 'root',
  factory: () => ({ cacheTagHeader: 'Cache-Tag', maxCacheTags: 500, transferState: true }),
});

/**
 * Provides the client and the options of the integration, for `ApplicationConfig.providers` (or any environment
 * injector). The first argument is a client, the options of `createClient()`, or a factory that returns a client
 * (called in an injection context, so it may `inject()` a configuration token). Something with `execute` and `request`
 * functions counts as a client.
 *
 * @param client - An `ExponentialClient`, `ClientOptions`, or `() => ExponentialClient`.
 * @param options - See `ExponentialAngularOptions`.
 * @returns Environment providers for `EXPONENTIAL_CLIENT` and `EXPONENTIAL_OPTIONS`.
 *
 * @example
 * ```ts
 * import { InjectionToken, inject, type ApplicationConfig } from '@angular/core';
 * import { createClient } from '@exponentialcms/client';
 * import { provideExponential } from '@exponentialcms/angular';
 *
 * // the options of createClient()
 * export const appConfig: ApplicationConfig = {
 *   providers: [provideExponential({ url: 'https://www.example.com', siteaccess: 'site' })],
 * };
 *
 * // a factory that reads a configuration token
 * const SITEACCESS = new InjectionToken<string>('siteaccess', { factory: () => 'site' });
 * export const factoryConfig: ApplicationConfig = {
 *   providers: [provideExponential(() => createClient({ url: 'https://www.example.com', siteaccess: inject(SITEACCESS) }), { cacheTagHeader: 'Surrogate-Key' })],
 * };
 * ```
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

/**
 * The client of the application. Call it in an injection context (a constructor, a field initializer, a factory, or
 * `runInInjectionContext`). Use it for what the query function does not do: mutations, persisted queries, uploads,
 * subscriptions, `execute()` with request options.
 *
 * @returns The `ExponentialClient` that `provideExponential()` provided.
 * @throws Angular's `NG0203` outside an injection context, and `NullInjectorError` when nothing provides the client.
 *
 * @example
 * ```ts
 * import { runInInjectionContext } from '@angular/core';
 * import { injectExponential } from '@exponentialcms/angular';
 *
 * const client = runInInjectionContext(injector, () => injectExponential());
 * const result = await client.persisted('articles', { limit: 10 });
 * console.log(result.cacheTags);
 * ```
 */
export function injectExponential(): ExponentialClient {
  return inject(EXPONENTIAL_CLIENT);
}

/**
 * The TransferState key of a query and its variables: `exp:<hash of the text>:<hash of the variables>`, with the
 * object keys sorted at every level, so `{ a: 1, b: 2 }` and `{ b: 2, a: 1 }` give the same key. The text counts
 * character by character (other whitespace is another key). Hashes are 53-bit cyrb53 in base 36.
 *
 * @param document - The query text (or a `TypedDocument`).
 * @param variables - The variables; none and `{}` give the same key.
 *
 * @example
 * ```ts
 * import { queryKey } from '@exponentialcms/angular';
 *
 * const NODE = 'query ($id: Int) { node(id: $id) { name } }';
 * queryKey(NODE, { id: 7, lang: 'eng-US' }) === queryKey(NODE, { lang: 'eng-US', id: 7 }); // true
 * queryKey(NODE) === queryKey(NODE, {});                                                   // true
 * queryKey(NODE, { id: 7 }) === queryKey(NODE, { id: 8 });                                 // false
 * ```
 */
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

/**
 * The query function `injectExponentialQuery()` returns: `(document, variables?) => Promise<data>`. It takes no
 * request options; use `injectExponential()` for those.
 *
 * @example
 * ```ts
 * import { runInInjectionContext } from '@angular/core';
 * import { gql } from '@exponentialcms/client';
 * import { injectExponentialQuery, type ExponentialQuery } from '@exponentialcms/angular';
 *
 * const query: ExponentialQuery = runInInjectionContext(injector, () => injectExponentialQuery());
 * const Node = gql<{ node: { name: string } | null }, { id: number }>`query ($id: Int) { node(id: $id) { name } }`;
 * const data = await query(Node, { id: 312 });
 * console.log(data.node?.name);
 * ```
 */
export type ExponentialQuery = <TData = unknown, TVariables extends Record<string, unknown> = Record<string, unknown>>(
  document: TypedDocument<TData, TVariables> | string,
  variables?: TVariables,
) => Promise<TData>;

/**
 * A query function bound to the injection context it was made in. On the server it runs the query, keeps the data in
 * `TransferState` (unless `transferState: false`), adds the answer's cache tags to the page's `RESPONSE_INIT` headers
 * (when Angular provides one), and holds a `PendingTasks` task while the request runs, so a zoneless server render
 * waits for it. In the browser it answers from `TransferState` when the server left the answer there (until the
 * application is stable, then the entry is forgotten) and otherwise asks the site. It throws what the client throws;
 * nothing is stored for a failed query.
 *
 * @returns An `ExponentialQuery`.
 *
 * @example
 * ```ts
 * import { runInInjectionContext } from '@angular/core';
 * import { injectExponentialQuery } from '@exponentialcms/angular';
 *
 * const ARTICLE = 'query ($id: Int) { node(id: $id) { name } }';
 * // in a component: private readonly query = injectExponentialQuery();
 * const query = runInInjectionContext(injector, () => injectExponentialQuery());
 * const data = await query<{ node: { name: string } | null }>(ARTICLE, { id: 312 });
 * ```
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
 * The data a server left in `TransferState` for a query, read at once (no Promise), for the initial value of a
 * signal: the first change detection in the browser then has the data, and hydration keeps the server's DOM.
 * `undefined` on the server, without an answer for that key, or with `transferState: false`; then run the query.
 * Reading it forgets the entry once the application is stable, as the query function does.
 *
 * @param document - The query text, exactly as the server ran it.
 * @param variables - The variables, in any key order.
 *
 * @example
 * ```ts
 * import { runInInjectionContext, signal } from '@angular/core';
 * import { injectExponentialQuery, injectTransferredAnswer } from '@exponentialcms/angular';
 *
 * const ARTICLE = 'query ($id: Int) { node(id: $id) { name } }';
 * type Data = { node: { name: string } | null };
 * runInInjectionContext(injector, () => {
 *   const article = signal(injectTransferredAnswer<Data>(ARTICLE, { id: 312 }));
 *   const query = injectExponentialQuery();
 *   if (!article()) void query<Data>(ARTICLE, { id: 312 }).then((data) => article.set(data));
 * });
 * ```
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
