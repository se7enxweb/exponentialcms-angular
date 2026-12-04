# 01: Providing and injecting the client

**Shows:** `provideExponential()` with the options of `createClient()`, with a client and with a factory;
`injectExponential()`; the tokens `EXPONENTIAL_CLIENT` and `EXPONENTIAL_OPTIONS`; what fails without a provider or
outside an injection context.

```bash
npm run build && npm run examples -- 01
```

The example runs real `@angular/core` with an environment injector, as `bootstrapApplication()` makes one. In an
application put the providers into `app.config.ts`:

```ts
import { type ApplicationConfig } from '@angular/core';
import { provideExponential } from '@exponentialcms/angular';

export const appConfig: ApplicationConfig = {
  providers: [provideExponential({ url: 'https://www.example.com', siteaccess: 'site' })],
};
```

| First argument | The client is |
|---|---|
| `ClientOptions` (`{ url, siteaccess, ... }`) | made by `createClient()` the first time it is injected |
| an `ExponentialClient` | that instance |
| a function | what the function returns, called in an injection context (it may `inject()`) |
