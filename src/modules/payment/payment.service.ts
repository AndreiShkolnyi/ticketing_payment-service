/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { RpcStatus } from '@choncinema/common'
import type {
	CreatePaymentMethodRequest,
	CreatePaymentRequest,
	DeletePaymentMethodRequest,
	GetUserPaymentMethodsRequest,
	ProcessPaymentEventRequest,
	VerifyPaymentMethodRequest
} from '@choncinema/contracts/gen/ts/payment'
import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { RpcException } from '@nestjs/microservices'
import {
	type PaymentMethod,
	PaymentMethodStatuses
} from '@prisma/generated/client'
import {
	ConfirmationEnum,
	CurrencyEnum,
	PaymentMethodsEnum,
	PaymentMethodStatusEnum,
	YookassaService
} from 'nestjs-yookassa'
import { lastValueFrom } from 'rxjs'

import { PaymentRepository } from './payment.repository'
import { BookingClientGrpc } from '@/clients/booking.client'

@Injectable()
export class PaymentService {
	private readonly HOSTS_APP: string
	public constructor(
		private readonly repo: PaymentRepository,
		private readonly configService: ConfigService,
		private readonly yookassaService: YookassaService,
		private readonly bookingClient: BookingClientGrpc
	) {
		this.HOSTS_APP = configService.getOrThrow('HOSTS_APP')
	}

	public async createPayment(data: CreatePaymentRequest) {
		const {
			userId,
			savePaymentMethod,
			paymentMethodId,
			screeningId,
			seats
		} = data

		const reservation = await lastValueFrom(
			this.bookingClient.createReservation({
				userId,
				screeingId: screeningId,
				seats
			})
		)

		const transaction = await this.repo.createPayment({
			amount: reservation.amount,
			userId,
			bookingId: reservation.orderId
		})

		let paymentMethod: PaymentMethod | null = null

		if (paymentMethodId) {
			paymentMethod =
				await this.repo.findPaymentMethodById(paymentMethodId)
			if (!paymentMethod) {
				throw new RpcException({
					code: RpcStatus.NOT_FOUND,
					message: 'Payment method not found'
				})
			}
		}

		const payment = await this.yookassaService.payments.create({
			amount: {
				value: transaction.amount,
				currency: CurrencyEnum.RUB
			},
			description: 'Payment for tickets',
			...(paymentMethodId
				? { payment_method_id: paymentMethod!.providerId! }
				: {
						payment_method_data: {
							type: PaymentMethodsEnum.BANK_CARD
						},
						save_payment_method: !!savePaymentMethod
					}),
			confirmation: {
				type: ConfirmationEnum.REDIRECT,
				return_url: `${this.HOSTS_APP}/account/tickets`
			},
			metadata: {
				payment_id: transaction.id,
				booking_id: reservation.orderId,
				user_id: userId
			}
		})

		await this.repo.updatePayment(transaction.id, {
			providerId: payment.id,
			metadata: JSON.stringify(payment)
		})

		const url =
			(payment.confirmation as { confirmation_url: string })
				?.confirmation_url ??
			`${this.HOSTS_APP}/account/tickets/callback`

		return {
			url
		}
	}

	public async processEvent(data: ProcessPaymentEventRequest) {
		const {
			paymentId,
			event,
			savePaymentMethod,
			providerMethodId,
			userId,
			cardFirst6,
			cardLast4,
			bookingId
		} = data

		const payment = await this.repo.findPaymentById(paymentId)

		if (!payment) {
			throw new RpcException({
				code: RpcStatus.NOT_FOUND,
				message: 'Payment not found'
			})
		}

		if (event === 'payment.waiting_for_capture') {
			try {
				await this.yookassaService.payments.capture(payment.providerId!)
			} catch {
				throw new RpcException({
					code: RpcStatus.INTERNAL,
					message: 'Failed to capture payment'
				})
			}
		}

		if (event === 'payment.succeeded') {
			await this.repo.markPaymentSuccess(payment.id)

			if (savePaymentMethod && providerMethodId) {
				const existed = await this.repo.findActivePaymentMethod(
					userId,
					providerMethodId
				)

				if (existed) return { ok: false }

				try {
					await this.repo.createPaymentMethod({
						type: 'BANK_CARD',
						providerId: providerMethodId,
						userId,
						status: PaymentMethodStatuses.ACTIVE,
						first6: cardFirst6,
						last4: cardLast4
					})
				} catch (error) {
					console.error(
						`Failed to create payment method for user ${userId}: ${JSON.stringify(error)}`
					)
				}

				try {
					await lastValueFrom(
						this.bookingClient.confirmBooking({
							bookingId,
							userId
						})
					)
				} catch (error) {
					console.error(
						`Failed to confirm booking for user ${userId}: ${JSON.stringify(error)}`
					)
					throw error
				}
			}
		}

		if (event === 'payment.canceled') {
			await this.repo.markPaymentCanceled(payment.id)
		}

		return { ok: true }
	}

	public async getUserPaymentMethods(data: GetUserPaymentMethodsRequest) {
		const { userId } = data
		const methods = await this.repo.findUserPaymentMethods(userId)

		return { methods }
	}

	public async createPaymentMethod(data: CreatePaymentMethodRequest) {
		const { userId } = data

		const method = await this.repo.createPaymentMethod({
			type: 'BANK_CARD',
			userId
		})

		const yookassa = await this.yookassaService.paymentMethods.create({
			confirmation: {
				type: ConfirmationEnum.REDIRECT,
				return_url: `${this.HOSTS_APP}/account/payment-methods/callback?payment_method_id=${method.id}`
			},
			type: PaymentMethodsEnum.BANK_CARD
		})

		await this.repo.updatePaymentMethod(method.id, {
			providerId: yookassa.id
		})

		return {
			id: method.id,
			url: yookassa.confirmation?.confirmation_url || ''
		}
	}

	public async verifyPaymentMethod(data: VerifyPaymentMethodRequest) {
		const { methodId, userId } = data
		const method = await this.repo.findPaymentMethodById(methodId)

		if (!method || method.userId !== userId) {
			throw new RpcException({
				code: RpcStatus.NOT_FOUND,
				message: 'Payment method not found'
			})
		}

		const yookassa = await this.yookassaService.paymentMethods.getById(
			method.providerId!
		)

		if (
			!yookassa.saved ||
			yookassa.status !== PaymentMethodStatusEnum.ACTIVE
		) {
			throw new RpcException({
				code: RpcStatus.NOT_FOUND,
				message: 'Payment method not found'
			})
		}

		await this.repo.updatePaymentMethod(method.id, {
			status: PaymentMethodStatuses.ACTIVE,
			first6: yookassa.card?.first6,
			last4: yookassa.card?.last4,
			bank: yookassa.card?.card_product?.name ?? 'Unknown',
			brand: yookassa.card?.card_type
		})

		return { ok: true }
	}

	public async deletePaymentMethod(data: DeletePaymentMethodRequest) {
		const { methodId, userId } = data
		const method = await this.repo.findPaymentMethodById(methodId)

		if (!method || method.userId !== userId) {
			throw new RpcException({
				code: RpcStatus.NOT_FOUND,
				message: 'Payment method not found'
			})
		}

		await this.repo.deletePaymentMethod(method.id)

		return {
			ok: true
		}
	}
}
