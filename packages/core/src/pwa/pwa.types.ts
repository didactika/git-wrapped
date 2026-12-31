/** How the worker answers a request. `bypass` means it does not touch it: the browser goes to the network as if there were no worker. */
export type Strategy = 'bypass' | 'navigate' | 'shell' | 'config';

export interface RequestFacts {
  method: string;
  /** Request mode: `navigate` for page loads. */
  mode?: string;
  url: string;
  /** The request carries an Authorization header. */
  authorization?: boolean;
}

/** What a response must look like to be stored: a complete, successful, same-origin answer that did not ask not to be kept. */
export interface ResponseFacts {
  status: number;
  type: string;
  cacheControl?: string | null;
  vary?: string | null;
  setCookie?: boolean;
}

/** The build description that the CLI writes into sw.js. */
export interface Build {
  version: string;
  files: string[];
}

/** How a stored shell file is kept fresh once it has been served. */
export type Revalidation =
  | 'none' // hashed files never change under the same name
  | 'worker' // the page itself: a new version arrives as a new worker (so page and files always belong to one build)
  | 'refetch';
