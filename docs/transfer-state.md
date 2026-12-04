# TransferState and hydration (deep dive)

**What this is.** Exactly how answers travel from the server render to the browser: the keys, when entries are
written, read and forgotten, and how to keep hydration flicker-free. **When to use it.** Any application with Angular
SSR.

Quick example, the component pattern:

```ts
import { Component, signal } from '@angular/core';
import { injectExponentialQuery, injectTransferredAnswer } from '@exponentialcms/angular';

const ARTICLE = 'query Article($id: Int) { node(id: $id) { name } }';
type Data = { node: { name: string } | null };

@Component({ selector: 'app-article', template: `<h1>{{ article()?.node?.name }}</h1>` })
export class ArticleComponent {
  private readonly query = injectExponentialQuery();
  readonly article = signal(injectTransferredAnswer<Data>(ARTICLE, { id: 868 }));
  constructor() {
    if (!this.article()) void this.query<Data>(ARTICLE, { id: 868 }).then((d) => this.article.set(d));
  }
}
```

## The life of an answer

| Where | Step | What happens |
|---|---|---|
| server | the query function runs | the client sends the request; a pending task holds the render |
| server | the answer arrives | `TransferState.set(queryKey(...), data)`; tags go to `RESPONSE_INIT` |
| server | the render ends | Angular serializes `TransferState` into `<script id="ng-state">` |
| browser | the application boots | Angular reads the script into `TransferState` |
| browser | `injectTransferredAnswer()` or the query function | the entry is returned without a request |
| browser | `ApplicationRef.whenStable()` resolves | every entry that was read is removed |
| browser | later calls | the site is asked |

Entries that were never read in the browser stay in `TransferState` (Angular keeps them for the page's lifetime);
they are harmless.

## Keys

`queryKey(document, variables)` is `exp:<hash of the query text>:<hash of the variables>`:

- object keys are sorted at every level, so key order never matters;
- the text counts exactly, whitespace included: share the query constant between server and browser (it is the same
  code in an Angular SSR app);
- `undefined` values disappear (JSON); a `Date` is keyed by its ISO string, as JSON writes it, so a `Date` and its
  `toISOString()` give the same key (an invalid date is keyed as `Invalid Date`);
- each hash has 53 bits.

## Why `injectTransferredAnswer()` exists

The query function returns a Promise: even from `TransferState`, its value arrives after the first change detection.
Hydration compares the server's DOM with the first render in the browser; a component that renders nothing first
destroys and rebuilds that DOM (a flicker, and lost hydration). `injectTransferredAnswer()` returns synchronously, so
a signal starts with the data and the first render matches.

## Switching it off

`provideExponential(client, { transferState: false })`: nothing is kept on the server and nothing is read in the
browser, so every query runs twice (once per side). Useful when answers are very large (they are inlined into the
HTML) or when pages are personal.

## Size

Every answer of the server render is inlined into the page as JSON. Ask only for what the page shows: a list of 100
items with rich text bodies can add hundreds of kilobytes to every page.

## Personal data

`TransferState` is part of the HTML. An answer of a signed-in visitor ends up in that visitor's page: fine for a
private page, wrong for a page a CDN caches. Private pages must not be cached publicly (see
[caching.md](caching.md#private-pages)).

## Without `ApplicationRef`

In a bare injector (tests, scripts) there is no `ApplicationRef`, so an entry is removed as soon as it is read: a
second reader gets `undefined` and asks the site.
