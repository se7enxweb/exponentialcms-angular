# Documentation of @exponentialcms/angular

**What this is.** The map of every page about `@exponentialcms/angular`, the Angular integration of the Exponential
CMS: the client as a provider, queries that run once on the server and hydrate in the browser, and the cache tags of
server-rendered pages. **When to use it.** Start here.

Quick example:

```ts
import { type ApplicationConfig } from '@angular/core';
import { provideExponential } from '@exponentialcms/angular';

export const appConfig: ApplicationConfig = { providers: [provideExponential({ url: 'https://www.example.com', siteaccess: 'site' })] };
```

## Start here

| You are | Read, in this order |
|---|---|
| **new to Exponential or to this package** | [getting-started.md](getting-started.md), [exponential-background.md](exponential-background.md), [examples 01 to 04](../examples/README.md), [glossary.md](glossary.md) |
| **an Angular developer** building pages | [providers.md](providers.md), [rich-text-and-images.md](rich-text-and-images.md), [transfer-state.md](transfer-state.md), [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md), [caching.md](caching.md), [revalidation.md](revalidation.md), [testing.md](testing.md) |
| **operations** (CDN, SSR server, the CMS) | [revalidation.md](revalidation.md), [caching.md](caching.md), [security.md](security.md), [performance.md](performance.md), [troubleshooting.md](troubleshooting.md) |
| **a maintainer** | [maintainers.md](maintainers.md), [api-reference.md](api-reference.md), [upgrading.md](upgrading.md) |

## All pages

| Page | What it covers |
|---|---|
| [getting-started.md](getting-started.md) | the first hour, step by step |
| [installation.md](installation.md) | package managers, versions, module formats |
| [configuration.md](configuration.md) | every parameter, option and token |
| [api-reference.md](api-reference.md) | every export, generated from the source's TSDoc |
| [providers.md](providers.md) | the three ways to provide a client, injection contexts, several clients |
| [rich-text-and-images.md](rich-text-and-images.md) | `ExpRichTextComponent` and `ExpImageComponent`: inputs, templates, safety |
| [transfer-state.md](transfer-state.md) | keys, the life of an answer, flicker-free hydration |
| [rendering-ssr-ssg-edge.md](rendering-ssr-ssg-edge.md) | client, on demand, prerender, zoneless, edge |
| [caching.md](caching.md) | TransferState, CDN tags, private pages, persisted queries |
| [revalidation.md](revalidation.md) | the webhook route in `server.ts` |
| [authentication.md](authentication.md) | keys on the server only, visitor tokens |
| [errors-and-retries.md](errors-and-retries.md) | what fails, what is retried, fallbacks, 404s |
| [i18n.md](i18n.md) | languages, siteaccesses, Angular i18n |
| [testing.md](testing.md) | the mock, injectors, TestBed, server and browser |
| [security.md](security.md) | the checklist |
| [performance.md](performance.md) | requests per view, HTML size |
| [troubleshooting.md](troubleshooting.md), [faq.md](faq.md) | help |
| [exponential-background.md](exponential-background.md) | the server: end point, keys, content model, cache tags, events |
| [glossary.md](glossary.md) | the terms, Angular terms included |
| [upgrading.md](upgrading.md), [maintainers.md](maintainers.md) | policy and development |
