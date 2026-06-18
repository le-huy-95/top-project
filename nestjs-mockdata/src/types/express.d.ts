import 'express';
import { AuthUser } from '../auth/jwt-payload.interface';

declare module 'express-serve-static-core' {
  interface Request {
    shopeeAuth?: {
      accessToken: string;
      shopId: string;
      partnerId: string;
      timestamp: number;
    };
    // Gắn bởi JwtAuthGuard cho các route chat dùng JWT.
    user?: AuthUser;
  }
}
