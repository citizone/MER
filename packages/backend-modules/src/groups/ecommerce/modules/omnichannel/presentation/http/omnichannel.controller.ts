import {
	Body,
	Controller,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { OmnichannelService } from "../../application/omnichannel.service";
import type { ChannelFeeStatus, ChannelType } from "../../domain/omnichannel";
import { OMNICHANNEL_PERMISSION } from "./permission";

interface ChannelBody {
	type: ChannelType;
	name: string;
	warehouseId: string;
	stockBuffer?: number;
	actorId?: string;
}

interface ImportBody {
	channelId: string;
	externalOrderId: string;
	customerId?: string;
	customer?: { name: string; phone?: string; email?: string };
	lines: {
		sku: string;
		quantity: number;
		unitPrice: number;
		vatRate?: number;
	}[];
	actorId?: string;
}

interface PreOrderBody {
	customerId: string;
	warehouseId?: string;
	channelId?: string;
	sku: string;
	quantity: number;
	unitPrice: number;
	depositAmount?: number;
	fulfillment?: "store-pickup" | "delivery";
	holdDays?: number;
	holdUntil?: number;
	actorId?: string;
}

/**
 * Omnichannel API (OMNI): sales channels, live channel availability
 * and external order import (idempotent per channel + external id).
 */
@Controller({ path: "orgs/:orgId/omnichannel", version: "1" })
export class OmnichannelController {
	constructor(
		@Inject(OmnichannelService) private readonly omni: OmnichannelService,
	) {}

	@Post("channels")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
	async createChannel(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ChannelBody,
	) {
		return {
			data: this.omni.createChannel(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("channels")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
	async listChannels(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("type") type?: ChannelType,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.omni.listChannels(
				orgId,
				{ type, search },
				{ page, pageSize },
			),
		};
	}

	@Get("channels/:channelId")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
	async getChannel(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("channelId", new ParseUUIDPipe()) channelId: string,
	) {
		return { data: this.omni.getChannel(orgId, channelId) };
	}

	@Patch("channels/:channelId")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
	async updateChannel(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("channelId", new ParseUUIDPipe()) channelId: string,
		@Body()
		body: {
			name?: string;
			warehouseId?: string;
			stockBuffer?: number;
			active?: boolean;
			actorId?: string;
		},
	) {
		return {
			data: this.omni.updateChannel(orgId, channelId, body, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("channels/:channelId/availability")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
	async getAvailability(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("channelId", new ParseUUIDPipe()) channelId: string,
	) {
		return { data: this.omni.getChannelAvailability(orgId, channelId) };
	}

	@Post("orders/import")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
	async importOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ImportBody,
	) {
		return {
			data: this.omni.importOrder(orgId, body, { actorId: body.actorId }),
		};
	}

	@Get("orders")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
	async listOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("channelId") channelId?: string,
		@Query("customerId") customerId?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.omni.listOrders(
				orgId,
				{ channelId, customerId, search },
				{ page, pageSize },
			),
		};
	}

	@Get("orders/:orderId")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
	async getOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("orderId", new ParseUUIDPipe()) orderId: string,
	) {
		return { data: this.omni.getOrder(orgId, orderId) };
	}

	// ── Pre-orders & click & collect (GAP-08 + GAP-11) ──────────────────

	// OMNI-UP26: import a marketplace fee/payout statement (JSON rows).
	@Post("fee-statements/import")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
	async importFeeStatement(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			channelId: string;
			rows: {
				externalOrderId: string;
				feeAmount: number;
				payoutAmount: number;
			}[];
			toleranceAmount?: number;
			actorId?: string;
		},
	) {
		return {
			data: this.omni.importChannelFeeStatement(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("fee-statements")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
	async listFeeStatements(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("channelId") channelId?: string,
		@Query("status") status?: ChannelFeeStatus,
	) {
		return {
			data: this.omni.listChannelFeeStatements(orgId, {
				channelId,
				status,
			}),
		};
	}

	// OMNI-UP26: total fees / payouts / discrepancies.
	@Get("fee-statements/report")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
	async feeReport(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("channelId") channelId?: string,
	) {
		return { data: this.omni.getChannelFeeReport(orgId, { channelId }) };
	}

	@Post("pre-orders")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
	async createPreOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: PreOrderBody,
	) {
		return {
			data: this.omni.createPreOrder(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("pre-orders")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
	async listPreOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("customerId") customerId?: string,
		@Query("channelId") channelId?: string,
		@Query("status") status?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.omni.listPreOrders(
				orgId,
				{
					customerId,
					channelId,
					search,
					status: status as
						| "pending"
						| "reserved"
						| "ready-for-pickup"
						| "picked-up"
						| "cancelled"
						| "expired"
						| undefined,
				},
				{ page, pageSize },
			),
		};
	}

	@Post("pre-orders/expire-overdue")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
	async expireOverduePreOrders(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.omni.expireOverduePreOrders(orgId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("pre-orders/:preOrderId")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
	async getPreOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("preOrderId", new ParseUUIDPipe()) preOrderId: string,
	) {
		return { data: this.omni.getPreOrder(orgId, preOrderId) };
	}

	@Post("pre-orders/:preOrderId/reserve")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
	async reservePreOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("preOrderId", new ParseUUIDPipe()) preOrderId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.omni.reservePreOrder(orgId, preOrderId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("pre-orders/:preOrderId/cancel")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
	async cancelPreOrder(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("preOrderId", new ParseUUIDPipe()) preOrderId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.omni.cancelPreOrder(orgId, preOrderId, {
				actorId: body?.actorId,
			}),
		};
	}

	// ── OMNI-PRICE-01: channel price lists & price sync ─────────────────

	@Post("channels/:channelId/prices")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
	async setChannelPrice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("channelId", new ParseUUIDPipe()) channelId: string,
		@Body() body: { sku: string; price: number; actorId?: string },
	) {
		return {
			data: this.omni.setChannelPrice(orgId, channelId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("channels/:channelId/prices")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
	async listChannelPrices(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("channelId", new ParseUUIDPipe()) channelId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.omni.listChannelPrices(
				orgId,
				{ channelId },
				{ page, pageSize },
			),
		};
	}

	@Get("price-sync/policy")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
	async getPriceSyncPolicy(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.omni.getPriceSyncPolicy(orgId) };
	}

	@Post("price-sync/policy")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
	async setPriceSyncPolicy(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			mode: "report-only" | "apply-master";
			driftThresholdPercent: number;
			actorId?: string;
		},
	) {
		return {
			data: this.omni.setPriceSyncPolicy(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("price-sync/run")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
	async runPriceSync(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			channelId?: string;
			policy?: {
				mode: "report-only" | "apply-master";
				driftThresholdPercent: number;
			};
			actorId?: string;
		},
	) {
		return {
			data: await this.omni.runPriceSync(orgId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Get("price-sync/drift")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
	async getPriceDrift(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("channelId") channelId?: string,
	) {
		return { data: await this.omni.getPriceDrift(orgId, { channelId }) };
	}

	@Get("price-sync/change-log")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.read")
	async listPriceChangeLog(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("channelId") channelId?: string,
		@Query("sku") sku?: string,
		@Query("search") search?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.omni.listPriceChangeLog(
				orgId,
				{ channelId, sku, search },
				{ page, pageSize },
			),
		};
	}

	@Post("pre-orders/:preOrderId/pickup")
	@SetMetadata(OMNICHANNEL_PERMISSION, "omnichannel.manage")
	async confirmPickup(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("preOrderId", new ParseUUIDPipe()) preOrderId: string,
		@Body() body: { pickupCode: string; actorId?: string },
	) {
		return {
			data: this.omni.confirmPickup(orgId, preOrderId, body, {
				actorId: body.actorId,
			}),
		};
	}
}
