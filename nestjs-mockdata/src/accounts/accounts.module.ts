import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountsSeedService } from './accounts-seed.service';
import { AccountsService } from './accounts.service';
import { Account } from './entities/account.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Account])],
  providers: [AccountsService, AccountsSeedService],
  exports: [AccountsService, TypeOrmModule],
})
export class AccountsModule {}
