# FAQ

**What this is.** Short answers about `@exponentialcms/angular`. **When to use it.** Before opening an issue.

Quick example: *How do I run a mutation?* With the client itself:

```ts
import { runInInjectionContext } from '@angular/core';
import { injectExponential } from '@exponentialcms/angular';

const client = runInInjectionContext(injector, () => injectExponential());
await client.request('mutation { publishDraft(id: 59338, version: 2) { status } }');
```

**Are there components or directives?**
Two standalone components, from `@exponentialcms/angular/components`: `ExpRichTextComponent` (`<exp-rich-text>`) for rich text fields and `ExpImageComponent`
(`<exp-image>`) for image aliases, shipped compiled for the Angular linker. See
[rich-text-and-images.md](rich-text-and-images.md). Everything else is providers and inject functions.

**Does it work with NgModules?**
Yes: `provideExponential()` returns environment providers, which an NgModule's `providers` accept.

**Does it need zone.js?**
No. Requests are pending tasks, so zoneless server renders wait for them.

**Observables instead of Promises?**
The query function returns a Promise. Wrap it with `from()` of RxJS, or use `toSignal()` on that.

**Why is my query run twice?**
Once on the server and once in the browser, because the browser did not find the server's answer: see
[troubleshooting.md](troubleshooting.md).

**Can I use persisted queries?**
Yes, with `injectExponential().persisted()`. They are not kept in TransferState by this package.

**Can I cache answers in the browser between pages?**
Not by this package. Keep data in a service, or use a cache library around the query function.

**Which Angular versions?**
19 and later; CI uses 22.

**Does it support prerendering?**
Yes, with TransferState; prerendered pages carry no cache tags.

**Is it free?**
MIT, GNU LGPL v2.1 or later, or GNU GPL v2.0 or later, at your choice (see [LICENSING.md](../LICENSING.md)).
