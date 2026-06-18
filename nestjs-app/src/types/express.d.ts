import { AuthUser } from '../auth/jwt-payload.interface';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
