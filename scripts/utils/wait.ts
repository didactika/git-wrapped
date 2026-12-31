import type { Page, PageFunction } from './playwright.types.ts';

export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits until a server answers, for half a minute at most. */
export async function serverUp(url: string): Promise<void> {
  const answers = (): Promise<boolean> =>
    fetch(url).then(
      (response) => response.ok,
      () => false,
    );
  for (const end = Date.now() + 30_000; !(await answers()); await sleep(100)) {
    if (Date.now() > end) throw new Error(`nothing answers at ${url}`);
  }
}

/**
 * Waits for a function of the page to return something truthy, without evaluating text in the page (the security policy does
 * not allow it).
 */
export async function waitFn<A>(
  page: Page,
  fn: PageFunction<A, unknown>,
  arg: A,
  { timeout = 15000 } = {},
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await page.evaluate(fn, arg)) return;
    await sleep(150);
  }
  throw new Error('timed out');
}
