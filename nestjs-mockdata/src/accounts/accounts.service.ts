import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Account, AccountType } from './entities/account.entity';

export interface CreateAccountInput {
  username: string;
  passwordHash: string;
  accountType: AccountType;
  externalId: string;
  displayName: string;
  shopId?: string | null;
  avatarUrl?: string | null;
}

@Injectable()
export class AccountsService {
  constructor(
    @InjectRepository(Account)
    private readonly accountRepository: Repository<Account>,
  ) {}

  findByUsername(username: string): Promise<Account | null> {
    return this.accountRepository.findOne({ where: { username } });
  }

  findById(id: string): Promise<Account | null> {
    return this.accountRepository.findOne({ where: { id } });
  }

  findByExternalId(externalId: string): Promise<Account | null> {
    return this.accountRepository.findOne({ where: { externalId } });
  }

  count(): Promise<number> {
    return this.accountRepository.count();
  }

  async create(input: CreateAccountInput): Promise<Account> {
    const account = this.accountRepository.create({
      username: input.username,
      passwordHash: input.passwordHash,
      accountType: input.accountType,
      externalId: input.externalId,
      displayName: input.displayName,
      shopId: input.shopId ?? null,
      avatarUrl: input.avatarUrl ?? null,
    });
    return this.accountRepository.save(account);
  }
}
