import { RpcStatus } from '@choncinema/common'
import type {
	CreateRefundRequest,
	ProcessRefundEventRequest
} from '@choncinema/contracts/gen/ts/refund'
import { Injectable } from '@nestjs/common'
import { RpcException } from '@nestjs/microservices'
import { YookassaService } from 'nestjs-yookassa'
import { lastValueFrom } from 'rxjs'

import { RefundRepository } from './refund.repository'
import { BookingClientGrpc } from '@/clients/booking.client'

@Injectable()
export class RefundService {
	public constructor(
		private readonly repository: RefundRepository,
		private readonly yookassaService: YookassaService,
		private readonly bookingClient: BookingClientGrpc
	) {}

	public async createRefund(data: CreateRefundRequest) {
		const { userId, bookingId } = data

		const payment = await this.repository.findPaymentByBookingId(bookingId)

		if (!payment || payment.userId !== userId) {
			throw new RpcException({
				code: RpcStatus.NOT_FOUND,
				message: 'Payment not found'
			})
		}

		const refund = await this.repository.createRefund({
			amount: payment.amount,
			payment: {
				connect: {
					id: payment.id
				}
			}
		})

		const yookassa = await this.yookassaService.refunds.create({
			payment_id: payment.providerId!
		})

		await this.repository.updateRefund(refund.id, {
			providerId: yookassa.id
		})

		return { ok: true }
	}

	public async processEvent(data: ProcessRefundEventRequest) {
		const { event, providerRefundId } = data

		const refund =
			await this.repository.findRefundByProviderId(providerRefundId)

		if (!refund) {
			throw new RpcException({
				code: RpcStatus.NOT_FOUND,
				message: 'Refund not found'
			})
		}

		if (event === 'refund.succeeded') {
			try {
				await this.repository.markRefundSuccess(refund.id)
				await this.repository.markPaymentRefunded(refund.paymentId)

				await lastValueFrom(
					this.bookingClient.cancelBooking({
						bookingId: refund.payment.bookingId,
						userId: refund.payment.userId
					})
				)

				return { ok: true }
			} catch {
				throw new RpcException({
					code: RpcStatus.INTERNAL,
					message: 'Failed to capture refund'
				})
			}
		}
	}
}
