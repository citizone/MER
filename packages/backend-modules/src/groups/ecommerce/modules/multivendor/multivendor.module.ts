import { Module } from "@nestjs/common";
import { AuditStore, DATABASE } from "@mer/backend-platform";
import { AuditActivityModule } from "../../../system/modules/audit-activity/audit-activity.module";
import { MultivendorController } from "./presentation/http/multivendor.controller";
import {
	MultivendorRepository,
	type MultivendorDatabase,
} from "./infrastructure/multivendor-repository";

/**
 * Multivendor marketplace: sellers with KYC, commission rules,
 * sale-split ledger and payouts on normalized Postgres tables
 * (migration 017-multivendor.sql).
 */
@Module({
	imports: [AuditActivityModule],
	controllers: [MultivendorController],
	providers: [
		{
			provide: MultivendorRepository,
			inject: [DATABASE, AuditStore],
			useFactory: (db: MultivendorDatabase, audit: AuditStore) =>
				new MultivendorRepository(db, audit),
		},
	],
	exports: [MultivendorRepository],
})
export class MultivendorModule {}
