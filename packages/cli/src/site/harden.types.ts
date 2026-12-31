/* ---------------------------------------------------------------------------------------------
 * Content security policy (CSP) of the generated site, headers and output checks.
 * ------------------------------------------------------------------------------------------- */

export interface CspOptions {
  /** Additional origins the page may connect to (https://host). Added to those derived from the configuration. */
  connect?: string[];
  /** Allows inline <style> elements (`style-src 'unsafe-inline'`). By default only style attributes are allowed. */
  styleInline?: boolean;
}

/* ---------------------------------------------------------------------------------------------
 * HTML
 * ------------------------------------------------------------------------------------------- */

export interface HardenResult {
  html: string;
  csp: string;
  removed: string[];
  scriptHashes: string[];
  styleHashes: string[];
}

export interface HardenSiteResult {
  applied: boolean;
  csp?: string;
  warnings: string[];
}
