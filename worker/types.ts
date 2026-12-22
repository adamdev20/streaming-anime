import type { Profile } from './db/schema';
import type { Env } from './env';

export interface AuthContext {
  user: {
    id: string;
    email: string;
    username: string;
    createdAt: number;
  };
  profile: Profile;
  sessionId: string;
}

export type AppEnv = {
  Bindings: Env;
  Variables: {
    auth: AuthContext;
  };
};
