/** Who the provider says is asking: the account of ACCOUNTS it is, and when it signed in (seconds) if that can be proved. */
export interface Caller {
  account: string;
  admin: boolean;
  signedInAt?: number;
}
