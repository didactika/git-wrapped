import type { Model } from '../model/schema';
import type { Counts } from '../model/schema';

/** Writer of an engine. `write` leaves in the database exactly the model for its instance. */
export interface Writer {
  write(model: Model): Promise<Counts>;
  close(): Promise<void>;
}
