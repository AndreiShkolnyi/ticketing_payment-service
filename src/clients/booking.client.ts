import type {
	BookingServiceClient,
	CancelBookingRequest,
	ConfirmBookingRequest,
	CreateReservationRequest
} from '@choncinema/contracts/gen/ts/booking'
import { Inject, Injectable, OnModuleInit } from '@nestjs/common'
import type { ClientGrpc } from '@nestjs/microservices'

@Injectable()
export class BookingClientGrpc implements OnModuleInit {
	private bookingService: BookingServiceClient

	public constructor(
		@Inject('BOOKING_PACKAGE') private readonly client: ClientGrpc
	) {}

	public onModuleInit() {
		this.bookingService =
			this.client.getService<BookingServiceClient>('BookingService')
	}

	public createReservation(req: CreateReservationRequest) {
		return this.bookingService.createReservation(req)
	}

	public confirmBooking(data: ConfirmBookingRequest) {
		return this.bookingService.confirmBooking(data)
	}

	public cancelBooking(data: CancelBookingRequest) {
		return this.bookingService.cancelBooking(data)
	}
}
