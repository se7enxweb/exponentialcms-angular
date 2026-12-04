# 04: Hydration

**Shows:** `injectTransferredAnswer()` and `injectExponentialQuery()` in the browser after a server render: answers
the server left in `TransferState` are read without a request until the application is stable, then forgotten.

```bash
npm run build && npm run examples -- 04
```

The pattern for a component:

```ts
import { signal } from '@angular/core';
import { injectExponentialQuery, injectTransferredAnswer } from '@exponentialcms/angular';

const ARTICLE = 'query Article($id: Int) { node(id: $id) { name } }';
type Data = { node: { name: string } | null };

export class ArticleComponent {
  private readonly query = injectExponentialQuery();
  readonly article = signal(injectTransferredAnswer<Data>(ARTICLE, { id: 868 }));

  constructor() {
    if (!this.article()) void this.query<Data>(ARTICLE, { id: 868 }).then((data) => this.article.set(data));
  }
}
```

- Use exactly the same query text in the server and the browser (the key hashes the text).
- `injectTransferredAnswer()` answers synchronously, so the first change detection has the data and the server's DOM
  is kept. With only the query function, the first render in the browser has no data and the DOM would flicker.
- Without an `ApplicationRef` (a test, a bare injector) an entry is removed as soon as it is read.
