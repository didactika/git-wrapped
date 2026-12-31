/**
 * The part of Playwright that the scripts use. Playwright is not a dependency of the repository (it comes from the container or
 * from scripts/e2e), so the type check of CI cannot read its own types.
 */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export type ColorScheme = 'light' | 'dark' | 'no-preference' | string;

export interface ContextOptions {
  viewport?: ViewportSize;
  colorScheme?: ColorScheme;
  locale?: string;
  userAgent?: string;
  deviceScaleFactor?: number;
  isMobile?: boolean;
  hasTouch?: boolean;
  reducedMotion?: 'reduce' | 'no-preference';
  serviceWorkers?: 'allow' | 'block';
  permissions?: string[];
  acceptDownloads?: boolean;
  bypassCSP?: boolean;
}

export interface LaunchOptions {
  executablePath?: string;
  args?: string[];
  ignoreDefaultArgs?: string[];
}

export interface ActionOptions {
  timeout?: number;
  force?: boolean;
}

export interface WaitOptions {
  timeout?: number;
  state?: 'attached' | 'detached' | 'visible' | 'hidden';
}

export interface ScreenshotOptions {
  path?: string;
  fullPage?: boolean;
  caret?: 'hide' | 'initial';
}

export interface RoleOptions {
  name?: string | RegExp;
  exact?: boolean;
}

export interface TextOptions {
  exact?: boolean;
}

export interface LocatorOptions {
  has?: Locator;
  hasText?: string | RegExp;
}

export type PageFunction<A, R> = (arg: A) => R | Promise<R>;

export interface Locator {
  first(): Locator;
  last(): Locator;
  nth(index: number): Locator;
  locator(selector: string, options?: LocatorOptions): Locator;
  getByRole(role: string, options?: RoleOptions): Locator;
  getByLabel(text: string | RegExp, options?: TextOptions): Locator;
  getByText(text: string | RegExp, options?: TextOptions): Locator;
  count(): Promise<number>;
  click(options?: ActionOptions): Promise<void>;
  tap(options?: ActionOptions): Promise<void>;
  hover(options?: ActionOptions): Promise<void>;
  focus(): Promise<void>;
  fill(value: string, options?: ActionOptions): Promise<void>;
  press(key: string): Promise<void>;
  check(options?: ActionOptions): Promise<void>;
  uncheck(options?: ActionOptions): Promise<void>;
  selectOption(value: string | { label: string }): Promise<unknown>;
  setInputFiles(files: { name: string; mimeType: string; buffer: Buffer }): Promise<void>;
  filter(options: LocatorOptions): Locator;
  or(other: Locator): Locator;
  dispatchEvent(type: string): Promise<void>;
  waitFor(options?: WaitOptions): Promise<void>;
  scrollIntoViewIfNeeded(): Promise<void>;
  boundingBox(): Promise<Box | null>;
  screenshot(options?: ScreenshotOptions): Promise<Buffer>;
  isVisible(): Promise<boolean>;
  isDisabled(): Promise<boolean>;
  isChecked(): Promise<boolean>;
  ariaSnapshot(): Promise<string>;
  innerText(): Promise<string>;
  textContent(): Promise<string | null>;
  inputValue(): Promise<string>;
  getAttribute(name: string): Promise<string | null>;
  allInnerTexts(): Promise<string[]>;
  allTextContents(): Promise<string[]>;
  evaluate<R>(fn: (element: HTMLElement) => R | Promise<R>): Promise<R>;
  evaluate<R, A>(fn: (element: HTMLElement, arg: A) => R | Promise<R>, arg: A): Promise<R>;
  evaluateAll<R>(fn: (elements: HTMLElement[]) => R | Promise<R>): Promise<R>;
}

export interface Keyboard {
  press(key: string): Promise<void>;
  type(text: string): Promise<void>;
}

export interface Mouse {
  click(x: number, y: number): Promise<void>;
  move(x: number, y: number): Promise<void>;
}

export interface Touchscreen {
  tap(x: number, y: number): Promise<void>;
}

export interface Request {
  url(): string;
  method(): string;
  postData(): string | null;
  allHeaders(): Promise<Record<string, string>>;
  failure(): { errorText: string } | null;
}

export interface Response {
  url(): string;
  status(): number;
  ok(): boolean;
  json(): Promise<any>;
  text(): Promise<string>;
}

export interface FulfillOptions {
  status?: number;
  contentType?: string;
  headers?: Record<string, string>;
  body?: string | Buffer;
  json?: unknown;
  response?: Response;
}

export interface Route {
  request(): Request;
  fulfill(options: FulfillOptions): Promise<void>;
  fetch(options?: { url?: string }): Promise<Response>;
  continue(): Promise<void>;
  fallback(): Promise<void>;
  abort(): Promise<void>;
}

export type UrlMatcher = string | RegExp | ((url: URL) => boolean);
export type RouteHandler = (route: Route) => unknown;

export interface ConsoleMessage {
  type(): string;
  text(): string;
}

export interface Download {
  suggestedFilename(): string;
  saveAs(path: string): Promise<void>;
}

export interface CdpSession {
  send(method: string, params?: Record<string, unknown>): Promise<any>;
  detach(): Promise<void>;
}

export interface PageEvents {
  console: ConsoleMessage;
  pageerror: Error;
  request: Request;
  requestfailed: Request;
  response: Response;
  download: Download;
  load: Page;
}

export interface Page {
  goto(url: string, options?: { waitUntil?: 'load' | 'networkidle' }): Promise<Response | null>;
  reload(): Promise<unknown>;
  goBack(): Promise<unknown>;
  url(): string;
  title(): Promise<string>;
  close(): Promise<void>;
  context(): BrowserContext;
  keyboard: Keyboard;
  mouse: Mouse;
  touchscreen: Touchscreen;
  request: { get(url: string): Promise<Response> };
  locator(selector: string, options?: LocatorOptions): Locator;
  getByRole(role: string, options?: RoleOptions): Locator;
  getByLabel(text: string | RegExp, options?: TextOptions): Locator;
  getByText(text: string | RegExp, options?: TextOptions): Locator;
  click(selector: string, options?: ActionOptions): Promise<void>;
  selectOption(selector: string, value: string): Promise<unknown>;
  isVisible(selector: string): Promise<boolean>;
  textContent(selector: string): Promise<string | null>;
  $eval<R>(selector: string, fn: (element: HTMLElement) => R): Promise<R>;
  $$eval<R>(selector: string, fn: (elements: HTMLElement[]) => R): Promise<R>;
  evaluate<R>(fn: () => R | Promise<R>): Promise<R>;
  evaluate<R, A>(fn: PageFunction<A, R>, arg: A): Promise<R>;
  evaluate(script: string): Promise<unknown>;
  addInitScript(script: string): Promise<void>;
  addInitScript<A>(fn: (arg: A) => unknown, arg?: A): Promise<void>;
  addStyleTag(options: { content: string }): Promise<unknown>;
  addScriptTag(options: { content: string }): Promise<unknown>;
  setContent(html: string): Promise<void>;
  setViewportSize(size: ViewportSize): Promise<void>;
  viewportSize(): ViewportSize | null;
  emulateMedia(options: { colorScheme: ColorScheme }): Promise<void>;
  screenshot(options?: ScreenshotOptions): Promise<Buffer>;
  route(url: UrlMatcher, handler: RouteHandler): Promise<void>;
  waitForSelector(selector: string, options?: WaitOptions): Promise<unknown>;
  waitForTimeout(ms: number): Promise<void>;
  waitForURL(url: UrlMatcher): Promise<void>;
  waitForLoadState(state?: 'load' | 'networkidle'): Promise<void>;
  waitForFunction(fn: () => unknown, arg?: unknown, options?: { timeout?: number }): Promise<unknown>;
  waitForEvent<E extends keyof PageEvents>(event: E, options?: { timeout?: number }): Promise<PageEvents[E]>;
  on<E extends keyof PageEvents>(event: E, listener: (payload: PageEvents[E]) => unknown): void;
}

export interface BrowserContext {
  newPage(): Promise<Page>;
  close(): Promise<void>;
  newCDPSession(page: Page): Promise<CdpSession>;
  addInitScript(script: string): Promise<void>;
  addInitScript<A>(fn: (arg: A) => unknown, arg?: A): Promise<void>;
  route(url: UrlMatcher, handler: RouteHandler): Promise<void>;
  setOffline(offline: boolean): Promise<void>;
  waitForEvent(event: 'page'): Promise<Page>;
}

export interface Browser {
  newContext(options?: ContextOptions): Promise<BrowserContext>;
  newPage(options?: ContextOptions): Promise<Page>;
  close(): Promise<void>;
}

export interface BrowserType {
  launch(options?: LaunchOptions): Promise<Browser>;
}
