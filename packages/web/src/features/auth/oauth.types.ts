export type GiteaType = 'gitea' | 'forgejo' | 'codeberg';

export type Target =
  | { provider: 'github' }
  | { provider: 'gitlab'; host: string }
  | { provider: GiteaType; host: string }
  | { provider: 'bitbucket' }
  | { provider: 'azure-devops'; tenant?: string };

export type SignInFailure = 'denied' | 'state' | 'exchange' | 'profile' | 'network' | 'config';
