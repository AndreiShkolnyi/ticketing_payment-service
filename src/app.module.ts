/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { PROTO_PATHS } from '@choncinema/contracts'
import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { ClientsModule, Transport } from '@nestjs/microservices'
import { YookassaModule } from 'nestjs-yookassa'

import { getYookassaConfig } from './config/yookassa.config'
import { PrismaModule } from './infra/prisma/prisma.module'
import { PaymentModule } from './modules/payment/payment.module'
import { RefundModule } from './modules/refund/refund.module'

@Module({
	imports: [
		ConfigModule.forRoot({ isGlobal: true }),
		ClientsModule.registerAsync([
			{
				name: 'BOOKING_PACKAGE',
				useFactory: (configService: ConfigService) => ({
					transport: Transport.GRPC,
					options: {
						package: 'booking.v1',
						protoPath: PROTO_PATHS.BOOKING,
						url: configService.getOrThrow<string>(
							'BOOKING_GRPC_URL'
						)
					}
				}),
				inject: [ConfigService]
			}
		]),
		YookassaModule.forRootAsync({
			useFactory: getYookassaConfig,
			inject: [ConfigService]
		}),
		PrismaModule,
		PaymentModule,
		RefundModule
	]
})
export class AppModule {}
