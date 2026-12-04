# 08: Several clients

**Shows:** a second `provideExponential()` in a child environment injector (a lazy route's `providers`, for example)
for another siteaccess, while the rest of the application keeps the root client.

```bash
npm run build && npm run examples -- 08
```

The nearest provider wins, as for every Angular token. With `@angular/router`, give a lazy route its own providers:

```ts
import { provideExponential } from '@exponentialcms/angular';

// `Routes` of @angular/router, reduced to what this block uses (this package does not depend on the router)
type Routes = { path: string; providers?: unknown[]; loadChildren?: () => Promise<unknown> }[];
declare function loadGermanRoutes(): Promise<unknown>;

export const routes: Routes = [
  { path: 'de', providers: [provideExponential({ url: 'https://www.example.com', siteaccess: 'ger' })], loadChildren: loadGermanRoutes },
];
```
