import { spawn, type ChildProcess } from 'node:child_process';
import { join } from 'node:path';
import { ROOT } from './paths.ts';

/** Serves a folder with scripts/dev/serve.ts in its own process. */
export function startServer(folder: string, port: number): ChildProcess {
  return spawn(process.execPath, [join(ROOT, 'scripts/dev/serve.ts'), folder, String(port)], { stdio: 'ignore' });
}
