/** The text of a file of the configuration repository, or the reason it could not be read. */
export type FileState =
  | { state: 'ready'; text: string; origin: 'repo' | 'demo' | 'site'; sha?: string }
  /** The repository answered and the file does not exist yet: the changes create it. */
  | { state: 'missing' }
  | { state: 'unavailable'; reason: 'unauthorized' | 'forbidden' | 'notfound' | 'network' | 'other' | 'norepo' };
