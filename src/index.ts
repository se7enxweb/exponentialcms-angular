/**
 * @exponentialcms/angular: Angular integration for the Exponential CMS. The client as a provider, queries that run
 * once on the server and hydrate in the browser (TransferState), and the purge tags of a server-rendered page.
 */

export {
  EXPONENTIAL_CLIENT,
  EXPONENTIAL_OPTIONS,
  injectExponential,
  injectExponentialQuery,
  injectTransferredAnswer,
  provideExponential,
  queryKey,
} from './providers.js';
export type { ExponentialAngularOptions, ExponentialQuery } from './providers.js';
