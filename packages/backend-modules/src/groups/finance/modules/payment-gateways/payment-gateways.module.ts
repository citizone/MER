import { Module } from "@nestjs/common";
import { AuditStore, registerPersistentStore } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { InMemoryPaymentGatewaysStore } from "./application/payment-gateways-store";
import { PaymentGatewaysService } from "./application/payment-gateways.service";
import { PaymentGatewaysController } from "./presentation/http/payment-gateways.controller";

/**
 * Payment gateways engine (group C): shared connections, transactions,
 * refunds, webhook inbox, reconciliation and simulator for MoMo,
 * ZaloPay, VNPay, VietQR, SePay and payOS. Wallet/bank facades import
 * this module and reuse the same service/store instance.
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [PaymentGatewaysController],
	providers: [
		{
			provide: InMemoryPaymentGatewaysStore,
			useFactory: () =>
				registerPersistentStore(
					"payment-gateways:InMemoryPaymentGatewaysStore",
					new InMemoryPaymentGatewaysStore(),
				),
		},
		{
			provide: PaymentGatewaysService,
			inject: [InMemoryPaymentGatewaysStore, AuditStore],
			useFactory: (store: InMemoryPaymentGatewaysStore, audit: AuditStore) =>
				new PaymentGatewaysService(store, { audit }),
		},
	],
	exports: [PaymentGatewaysService, InMemoryPaymentGatewaysStore],
})
export class PaymentGatewaysModule {}
