import {
	Injectable,
	Logger,
	OnModuleDestroy,
	OnModuleInit
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/generated/client'

@Injectable()
export class PrismaService
	extends PrismaClient
	implements OnModuleInit, OnModuleDestroy
{
	private readonly logger = new Logger(PrismaService.name)

	constructor(private readonly configService: ConfigService) {
		const adapter = new PrismaPg({
			user: configService.getOrThrow('DATABASE_USERNAME'),
			host: configService.getOrThrow('DATABASE_HOST'),
			database: configService.getOrThrow('DATABASE_NAME'),
			password: configService.getOrThrow('DATABASE_PASSWORD'),
			port: configService.getOrThrow('DATABASE_PORT')
		})

		super({ adapter })
	}

	async onModuleInit() {
		const start = Date.now()

		this.logger.log('Connection to db...')

		try {
			await this.$connect()
			const ms = Date.now() - start

			this.logger.log(`Connected to db in ${ms}ms`)
		} catch (error) {
			this.logger.error('Failed to connect to db', error)
			throw error
		}
	}

	async onModuleDestroy() {
		this.logger.log('Disconnecting from db...')
		try {
			await this.$disconnect()
			this.logger.log('Disconnected from db')
		} catch (err) {
			this.logger.error('Failed to disconnect from db', err)
		}
	}
}
