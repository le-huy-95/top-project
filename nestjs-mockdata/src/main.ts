import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.enableCors({ origin: '*' });
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
    }),
  );

  // Trang đăng nhập mock (Authorization): http://localhost:3002/shopee-login.html
  app.useStaticAssets(join(process.cwd(), 'public'));

  const port = process.env.PORT ?? 3002;
  await app.listen(port);
  console.log(`nestjs-mockdata running on http://localhost:${port}`);
}
bootstrap();
