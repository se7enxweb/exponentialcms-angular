// Ambient names the documentation's code blocks may use without setting them up first (scripts/check-doc-blocks.mjs
// type-checks every block with this file). Each stands for something your own application has.
import type { EnvironmentInjector } from '@angular/core';
import type { ExponentialClient } from '@exponentialcms/client';

declare global {
  /** A client of your site, as `createClient({ url, siteaccess })` makes it. */
  const client: ExponentialClient;
  /** An environment injector of your application with `provideExponential()` in it (a component, a test). */
  const injector: EnvironmentInjector;
  /** The address of your site, `https://www.example.com`. */
  const url: string;
  /** The Web Request your server received (server.ts of Angular SSR). */
  const request: Request;
}

export {};
