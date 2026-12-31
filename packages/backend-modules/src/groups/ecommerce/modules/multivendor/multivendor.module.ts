import { Module } from "@nestjs/common";
import { DATABASE } from "@mer/backend-platform";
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
	controllers: [MultivendorController],
	providers: [
		{
			provide: MultivendorRepository,
			inject: [DATABASE],
			useFactory: (db: MultivendorDatabase) =>
				new MultivendorRepository(db),
		},
	],
	exports: [MultivendorRepository],
})
export class MultivendorModule {}
