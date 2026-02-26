/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable } from '@nestjs/common'
import { PaymentMethodStatuses, PaymentStatus } from '@prisma/generated/enums'
import {
	PaymentCreateInput,
	PaymentMethodCreateInput,
	PaymentMethodUpdateInput,
	PaymentUpdateInput
} from '@prisma/generated/models'
import { PrismaService } from 'src/infra/prisma/prisma.service'

@Injectable()
export class PaymentRepository {
	public constructor(private readonly prismaService: PrismaService) {}

	public findPaymentById(id: string) {
		return this.prismaService.payment.findUnique({ where: { id } })
	}

	public createPayment(data: PaymentCreateInput) {
		return this.prismaService.payment.create({ data })
	}

	public updatePayment(id: string, data: PaymentUpdateInput) {
		return this.prismaService.payment.update({ where: { id }, data })
	}

	public markPaymentSuccess(id: string) {
		return this.prismaService.payment.update({
			where: { id },
			data: {
				status: PaymentStatus.SUCCESS
			}
		})
	}

	public markPaymentCanceled(id: string) {
		return this.prismaService.payment.update({
			where: { id },
			data: {
				status: PaymentStatus.FAILED
			}
		})
	}

	public findUserPaymentMethods(userId: string) {
		return this.prismaService.paymentMethod.findMany({
			where: { userId, status: PaymentMethodStatuses.ACTIVE },
			select: {
				id: true,
				bank: true,
				brand: true,
				first6: true,
				last4: true
			}
		})
	}

	public findPaymentMethodById(id: string) {
		return this.prismaService.paymentMethod.findUnique({ where: { id } })
	}

	public findActivePaymentMethod(userId: string, providerId: string) {
		return this.prismaService.paymentMethod.findFirst({
			where: {
				userId,
				providerId,
				status: PaymentMethodStatuses.ACTIVE
			}
		})
	}

	public createPaymentMethod(data: PaymentMethodCreateInput) {
		return this.prismaService.paymentMethod.create({ data })
	}

	public updatePaymentMethod(id: string, data: PaymentMethodUpdateInput) {
		return this.prismaService.paymentMethod.update({ where: { id }, data })
	}

	public deletePaymentMethod(id: string) {
		return this.prismaService.paymentMethod.delete({ where: { id } })
	}
}
