// Module shims for the documentation's code blocks: packages a page shows but this package does not install. Each
// declares only what the blocks use; your application gets the real types from the package itself.
declare module 'express' {
  interface Request { headers: Record<string, string | string[] | undefined>; url: string; body: unknown }
  interface Response { status(code: number): Response; send(body: string): void; setHeader(name: string, value: string): void }
  type Handler = (req: Request, res: Response, next: () => void) => unknown;
  interface Express { post(path: string, ...handlers: Handler[]): void; use(...handlers: Handler[]): void }
  interface ExpressFactory {
    (): Express;
    raw(options: { type: string; limit?: string }): Handler;
  }
  const express: ExpressFactory;
  export default express;
}
