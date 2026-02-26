import type {
	CreateRefundRequest,
	CreateRefundResponse,
	ProcessRefundEventRequest
} from '@choncinema/contracts/gen/ts/refund'
import { Controller } from '@nestjs/common'
import { GrpcMethod } from '@nestjs/microservices'

import { RefundService } from './refund.service'

@Controller()
export class RefundController {
	constructor(private readonly refundService: RefundService) {}

	@GrpcMethod('RefundService', 'CreateRefund')
	public async createRefund(
		data: CreateRefundRequest
	): Promise<CreateRefundResponse> {
		return await this.refundService.createRefund(data)
	}

	@GrpcMethod('RefundService', 'ProcessRefundEvent')
	public async processEvent(data: ProcessRefundEventRequest) {
		return await this.refundService.processEvent(data)
	}
}
