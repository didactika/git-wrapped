import type { AnalyticsEngine } from '@git-wrapped/core';

/** Where to connect and with what. It is never logged whole: it carries credentials. */
export interface Connection {
  engine: AnalyticsEngine;
  /** The address without user or password (MongoDB and Neo4j use it as it is). */
  url: string;
  host: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
  /** Encryption with certificate verification. */
  tls: boolean;
  /** Values that cannot appear in any message. */
  secrets: string[];
}
