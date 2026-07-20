import { randomBytes } from 'crypto'
import { Global, Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { JwtModule } from '@nestjs/jwt'
import { PrismaModule } from '@database/prisma.module'
import type { Env } from '@config/env.schema'
import { AuthController } from '@modules/auth/auth.controller'
import { AuthService } from '@modules/auth/auth.service'
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard'
import { JWT_ALGORITHMS } from '@modules/auth/jwt-algorithms'

@Global()
@Module({
  imports: [
    PrismaModule,
    ConfigModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService<Env>) => ({
        secret: configService.get('JWT_SECRET') ?? randomBytes(32).toString('hex'),
        signOptions: {
          expiresIn: configService.get('JWT_EXPIRY') ?? '15m',
          algorithm: JWT_ALGORITHMS[0],
        },
        verifyOptions: {
          algorithms: JWT_ALGORITHMS,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard],
  exports: [AuthService, JwtModule, JwtAuthGuard],
})
export class AuthModule {}
