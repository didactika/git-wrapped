/** Health check for HEALTHCHECK: exits with 0 if the local service answers. */
export async function healthcheck(port: number, f: typeof fetch = fetch): Promise<boolean> {
  try {
    return (await f(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(3000) })).ok;
  } catch {
    return false;
  }
}
