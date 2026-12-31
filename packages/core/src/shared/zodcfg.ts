import { z } from 'zod';

/**
 * Zod compiles faster validators with `new Function`, and before that it probes whether the page allows it.
 * The site's content security policy forbids `unsafe-eval`, so the probe (which is caught) is still reported as a
 * violation in the console of every visitor. Turning the compiler off removes both the probe and the violation; the
 * results are the same and the only cost is a little speed on a handful of small objects.
 * Import this module first in every file that creates a schema.
 */
z.config({ jitless: true });
