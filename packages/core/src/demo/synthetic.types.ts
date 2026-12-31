export interface Persona {
  id: string;
  name: string;
  login: string;
  /** Approximate commits per year. */
  perYear: number;
  /** From 0 to 1: tendency to work at night. */
  night: number;
  repos: string[];
  peers: string[];
}
