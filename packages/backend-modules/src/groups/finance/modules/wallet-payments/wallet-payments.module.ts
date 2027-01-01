import { Module } from "@nestjs/common";
import { PaymentGatewaysModule } from "../payment-gateways/payment-gateways.module";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { WalletPaymentsController } from "./presentation/http/wallet-payments.controller";

/**
 * Wallet payments facade (MoMo + ZaloPay) over the shared payment-gateways engine: imports
 * PaymentGatewaysModule and reuses its service/store, so state is
 * never duplicated between core and facades.
 */
@Module({
	imports: [AuditActivityModule, PaymentGatewaysModule],
	controllers: [WalletPaymentsController],
	exports: [PaymentGatewaysModule],
})
export class WalletPaymentsModule {}
