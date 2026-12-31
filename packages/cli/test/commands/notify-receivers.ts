/**
 * Loaded with `--import` into the real command line by notify.it.ts, and into nothing else. Every request goes to the local
 * receivers of the test under the name of the host it was meant for, and a host the test does not stand for is refused, so
 * nothing can leave the machine. With GW_IT_NOW the process believes it is that instant.
 */
export {};

const receivers = process.env.GW_IT_RECEIVERS;
const HOSTS = ['api.github.com', 'gitlab.example.com', 'hooks.example.org'];
const send = globalThis.fetch;

globalThis.fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.protocol !== 'https:' || !HOSTS.includes(url.host))
    return Promise.reject(new Error(`the test stands for no such receiver: ${url.host}`));
  return send(`${receivers}/${url.host}${url.pathname}${url.search}`, init);
};

if (process.env.GW_IT_NOW) {
  const Real = Date;
  const at = Real.parse(process.env.GW_IT_NOW);
  globalThis.Date = class extends Real {
    constructor(...args: unknown[]) {
      super(...((args.length ? args : [at]) as [number]));
    }
    static now() {
      return at;
    }
  } as DateConstructor;
}
