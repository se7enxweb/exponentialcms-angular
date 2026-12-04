/**
 * Angular helpers for the examples: an environment injector as an application or a test has one, stand-ins for
 * PendingTasks and ApplicationRef that you can observe, and the hand-over of TransferState from a server render to a
 * browser (what Angular does with the <script id="ng-state"> of the page). Real @angular/core is used throughout; only
 * the render itself (platform-server, platform-browser) is not.
 */
import {
  ApplicationRef,
  Injector,
  PLATFORM_ID,
  PendingTasks,
  RESPONSE_INIT,
  TransferState,
  createEnvironmentInjector,
  makeStateKey,
  type EnvironmentInjector,
  type EnvironmentProviders,
  type Provider,
} from '@angular/core';

/** An environment injector with these providers (the root injector of a small application). */
export function environment(providers: (Provider | EnvironmentProviders)[], parent?: EnvironmentInjector): EnvironmentInjector {
  return createEnvironmentInjector(providers, parent ?? (Injector.NULL as unknown as EnvironmentInjector));
}

/** PendingTasks that count: `open` is the number of tasks running now, `seen` the most at any time. */
export function countingPendingTasks(): { provider: Provider; open: () => number; seen: () => number } {
  let open = 0;
  let seen = 0;
  const tasks = {
    add: () => {
      open++;
      seen = Math.max(seen, open);
      return () => void open--;
    },
  };
  return { provider: { provide: PendingTasks, useValue: tasks }, open: () => open, seen: () => seen };
}

/** An ApplicationRef whose whenStable() you resolve yourself with `stable()`. */
export function controllableAppRef(): { provider: Provider; stable: () => Promise<void> } {
  let resolve: () => void = () => undefined;
  const whenStable = new Promise<void>((r) => (resolve = r));
  const ref = { whenStable: () => whenStable };
  return {
    provider: { provide: ApplicationRef, useValue: ref },
    stable: async () => {
      resolve();
      await new Promise((r) => setImmediate(r));
    },
  };
}

/** The providers of a server render with on-demand rendering (RESPONSE_INIT present). */
export function serverProviders(state: TransferState, init: ResponseInit): Provider[] {
  return [
    { provide: PLATFORM_ID, useValue: 'server' },
    { provide: TransferState, useValue: state },
    { provide: RESPONSE_INIT, useValue: init },
  ];
}

/** The browser's TransferState after hydration: every entry the server serialized into the page. */
export function browserStateFrom(server: TransferState): TransferState {
  const browser = new TransferState();
  const json = JSON.parse(server.toJson()) as Record<string, unknown>;
  for (const [key, value] of Object.entries(json)) browser.set(makeStateKey(key), value);
  return browser;
}
