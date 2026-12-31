import { CACHE_PREFIX, isPrivatePath, relativePath } from '@git-wrapped/core/pwa';

/**
 * Signing out leaves nothing of the person in Cache Storage. The worker never stores personal data, so normally there is nothing to
 * remove; this is a second lock: every stored request that the rules call private is deleted, from any cache of the site.
 * Returns how many entries it removed.
 */
export async function purgePrivateCaches(scope: string = new URL('./', document.baseURI).href): Promise<number> {
  if (typeof caches === 'undefined') return 0;
  let removed = 0;
  try {
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) {
        const rel = relativePath(req.url, scope);
        const ours = name.startsWith(CACHE_PREFIX);
        // A cache that is not the shell's holds something this site did not put there: it is not touched unless it is private data.
        if ((rel !== null && isPrivatePath(rel)) || (!ours && rel !== null && /\/data\//.test(`/${rel}`))) {
          if (await cache.delete(req)) removed++;
        }
      }
    }
  } catch {
    /* storage unavailable: nothing to clean */
  }
  return removed;
}
