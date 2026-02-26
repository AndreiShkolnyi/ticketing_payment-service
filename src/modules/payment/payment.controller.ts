import type {
	CreatePaymentMethodRequest,
	CreatePaymentMethodResponse,
	CreatePaymentRequest,
	CreatePaymentResponse,
	DeletePaymentMethodRequest,
	DeletePaymentMethodResponse,
	GetUserPaymentMethodsRequest,
	ProcessPaymentEventRequest,
	ProcessPaymentEventResponse,
	VerifyPaymentMethodRequest,
	VerifyPaymentMethodResponse
} from '@choncinema/contracts/gen/ts/payment'
import { Controller } from '@nestjs/common'
import { GrpcMethod } from '@nestjs/microservices'

import { PaymentService } from './payment.service'

@Controller()
export class PaymentController {
	constructor(private readonly paymentService: PaymentService) {}

	@GrpcMethod('PaymentService', 'CreatePayment')
	public async createPayment(
		data: CreatePaymentRequest
	): Promise<CreatePaymentResponse> {
		return await this.paymentService.createPayment(data)
	}

	@GrpcMethod('PaymentService', 'ProcessPaymentEvent')
	public async processEvent(
		data: ProcessPaymentEventRequest
	): Promise<ProcessPaymentEventResponse> {
		return await this.paymentService.processEvent(data)
	}

	@GrpcMethod('PaymentService', 'GetUserPaymentMethods')
	public async getUserPaymentMethods(data: GetUserPaymentMethodsRequest) {
		return await this.paymentService.getUserPaymentMethods(data)
	}

	@GrpcMethod('PaymentService', 'CreatePaymentMethod')
	public async createPaymentMethod(
		data: CreatePaymentMethodRequest
	): Promise<CreatePaymentMethodResponse> {
		return await this.paymentService.createPaymentMethod(data)
	}

	@GrpcMethod('PaymentService', 'VerifyPaymentMethod')
	public async verifyPaymentMethod(
		data: VerifyPaymentMethodRequest
	): Promise<VerifyPaymentMethodResponse> {
		return await this.paymentService.verifyPaymentMethod(data)
	}

	@GrpcMethod('PaymentService', 'DeletePaymentMethod')
	public async deletePaymentMethod(
		data: DeletePaymentMethodRequest
	): Promise<DeletePaymentMethodResponse> {
		return await this.paymentService.deletePaymentMethod(data)
	}
}
