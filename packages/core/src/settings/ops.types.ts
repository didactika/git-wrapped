/**
 * The changes of the administration area. Every form writes small, named changes (operations) instead of whole files:
 * they are applied to the file where it is kept (the repository or the store of settings), so what the page
 * does not know about (comments, other keys, people it cannot see) is never overwritten.
 */
export type FileId = 'config' | 'rules';
export type Op =
  | { k: 'set'; file: FileId; key: string; value: unknown }
  | { k: 'unset'; file: FileId; key: string }
  /** Creates or updates (field by field) the item of a list of objects whose `id` matches. */
  | { k: 'upsert'; file: FileId; key: string; id: string; value: Record<string, unknown>; replace?: boolean }
  | { k: 'drop'; file: FileId; key: string; id: string }
  /** Adds or removes a text in a list of texts (exclude, admins). */
  | { k: 'add'; file: FileId; key: string; value: string }
  | { k: 'del'; file: FileId; key: string; value: string };
