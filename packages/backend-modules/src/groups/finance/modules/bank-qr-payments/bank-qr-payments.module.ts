import { Module } from "@nestjs/common";
import { PaymentGatewaysModule } from "../payment-gateways/payment-gateways.module";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { BankQrPaymentsController } from "./presentation/http/bank-qr-payments.controller";

/**
 * Bank QR payments facade (VNPay + VietQR + SePay + payOS) over the shared payment-gateways engine: imports
 * PaymentGatewaysModule and reuses its service/store, so state is
 * never duplicated between core and facades.
 */
@Module({
	imports: [AuditActivityModule, PaymentGatewaysModule],
	controllers: [BankQrPaymentsController],
	exports: [PaymentGatewaysModule],
})
export class BankQrPaymentsModule {}
