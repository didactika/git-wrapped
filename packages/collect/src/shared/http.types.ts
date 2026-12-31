export interface RequestOptions {
  /** Pause between retries (tests replace it). */
  sleep?: (ms: number) => Promise<void>;
  /**
   * Longest wait on a rate limit, in seconds. Above MAX_WAIT_SECONDS, the waits the server asks for to
   * reset the limit do not use up the retries of passing failures (they have their own cap).
   */
  maxWaitSeconds?: number;
  /** Called before one of those long waits, with the time of the retry. */
  onWait?: (until: Date) => void;
  /** Clock in milliseconds (tests replace it). */
  now?: () => number;
}

/** What is known of a passing failure when deciding how long to wait. */
export interface Failure {
  headers?: Headers;
  limited?: boolean;
  secondary?: boolean;
  exhausted?: boolean;
}
