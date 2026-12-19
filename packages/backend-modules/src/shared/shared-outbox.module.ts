import { Module } from "@nestjs/common";
import { registerPersistentStore } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";

/**
 * The one process-wide domain-event outbox for the sales / supply /
 * finance modules. Before this module existed every Nest module
 * provided its own `new OutboxStore()`, so cross-module events never
 * crossed: purchasing appended `pur.goods-received` to its private
 * outbox while finance subscribed (if at all) on a different instance,
 * and no payable was ever built from a goods receipt in the composed
 * API. Modules import this instead of providing OutboxStore locally;
 * Nest keeps a single instance per application, and each service
 * factory registers its handlers on that shared instance.
 */
@Module({
	providers: [
		{
			provide: OutboxStore,
			useFactory: () =>
				registerPersistentStore(
					"shared:OutboxStore",
					new OutboxStore(),
				),
		},
	],
	exports: [OutboxStore],
})
export class SharedOutboxModule {}
