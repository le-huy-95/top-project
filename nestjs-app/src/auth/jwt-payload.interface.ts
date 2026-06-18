import { AccountType } from '../accounts/entities/account.entity';

export interface JwtPayload {
  sub: string;
  externalId: string;
  accountType: AccountType;
  shopId: string | null;
  displayName: string;
}

export interface AuthUser {
  id: string;
  externalId: string;
  accountType: AccountType;
  shopId: string | null;
  displayName: string;
}
