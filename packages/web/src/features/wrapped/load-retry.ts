/** Loads something that travels in its own chunk; a download that fails is asked for once more. */
export const loadRetrying = <T>(load: () => Promise<T>): Promise<T> => load().catch(load);
