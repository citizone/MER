import {
	Body,
	Controller,
	Delete,
	Get,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { ProductPimService } from "../../application/product-pim.service";
import type {
	GenerateChannelContentInput,
	ProductVariantInput,
	ProfileInput,
} from "../../application/product-pim.service";
import type {
	AttributeDefinition,
	MediaReference,
	PriceScope,
	ProductVariantKind,
	ProductVariantStatus,
	ProfileStatus,
	PublishableField,
} from "../../domain/product-pim";
import { PRODUCT_PIM_PERMISSION } from "./permission";

/**
 * Product information management API (PIM): attribute sets by category,
 * rich product profiles with completeness scoring, and the review
 * workflow that gates storefront publishing.
 */
@Controller({ path: "orgs/:orgId/pim", version: "1" })
export class ProductPimController {
	constructor(
		@Inject(ProductPimService)
		private readonly pim: ProductPimService,
	) {}

	@Post("attribute-sets")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async createAttributeSet(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			category?: string;
			attributes: AttributeDefinition[];
			actorId?: string;
		},
	) {
		return {
			data: this.pim.createAttributeSet(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("attribute-sets")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async listAttributeSets(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return { data: this.pim.listAttributeSets(orgId, { page, pageSize }) };
	}

	@Get("attribute-sets/:setId")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async getAttributeSet(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("setId", new ParseUUIDPipe()) setId: string,
	) {
		return { data: this.pim.getAttributeSet(orgId, setId) };
	}

	@Patch("attribute-sets/:setId")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async updateAttributeSet(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("setId", new ParseUUIDPipe()) setId: string,
		@Body()
		body: {
			name?: string;
			category?: string;
			attributes?: AttributeDefinition[];
			actorId?: string;
		},
	) {
		return {
			data: this.pim.updateAttributeSet(orgId, setId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("profiles")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async upsertProfile(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ProfileInput & { productId: string; actorId?: string },
	) {
		return {
			data: this.pim.upsertProfile(orgId, body.productId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("profiles")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async listProfiles(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: ProfileStatus,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.pim.listProfiles(orgId, { status }, { page, pageSize }),
		};
	}

	@Get("profiles/by-product/:productId")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async getProfileByProduct(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("productId", new ParseUUIDPipe()) productId: string,
	) {
		return { data: this.pim.getProfileByProduct(orgId, productId) };
	}

	@Get("profiles/:profileId")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async getProfile(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("profileId", new ParseUUIDPipe()) profileId: string,
	) {
		return { data: this.pim.getProfile(orgId, profileId) };
	}

	@Patch("profiles/:profileId")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async updateProfile(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("profileId", new ParseUUIDPipe()) profileId: string,
		@Body() body: ProfileInput & { actorId?: string },
	) {
		return {
			data: this.pim.updateProfile(orgId, profileId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("profiles/:profileId/submit")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async submitProfile(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("profileId", new ParseUUIDPipe()) profileId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.pim.submitProfile(orgId, profileId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("profiles/:profileId/approve")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async approveProfile(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("profileId", new ParseUUIDPipe()) profileId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.pim.approveProfile(orgId, profileId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("profiles/:profileId/reject")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async rejectProfile(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("profileId", new ParseUUIDPipe()) profileId: string,
		@Body() body: { reason: string; actorId?: string },
	) {
		return {
			data: this.pim.rejectProfile(orgId, profileId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("profiles/:profileId/reopen")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async reopenProfile(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("profileId", new ParseUUIDPipe()) profileId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.pim.reopenProfile(orgId, profileId, {
				actorId: body?.actorId,
			}),
		};
	}

	// ── PIM-03: channel profiles, version history, SKU mappings ─────

	@Put("profiles/:profileId/channels/:channel")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async upsertChannelProfile(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("profileId", new ParseUUIDPipe()) profileId: string,
		@Param("channel") channel: string,
		@Body()
		body: {
			title?: string;
			shortDescription?: string;
			longDescription?: string;
			attributes?: Record<string, unknown>;
			media?: MediaReference[];
			actorId?: string;
		},
	) {
		return {
			data: this.pim.upsertChannelProfile(
				orgId,
				profileId,
				channel,
				body,
				{
					actorId: body.actorId,
				},
			),
		};
	}

	@Get("profiles/:profileId/channels/:channel")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async getChannelProfile(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("profileId", new ParseUUIDPipe()) profileId: string,
		@Param("channel") channel: string,
	) {
		return {
			data: this.pim.getEffectiveChannelProfile(
				orgId,
				profileId,
				channel,
			),
		};
	}

	@Get("profiles/:profileId/versions")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async listProfileVersions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("profileId", new ParseUUIDPipe()) profileId: string,
	) {
		return { data: this.pim.listProfileVersions(orgId, profileId) };
	}

	@Post("channel-sku-mappings")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async setChannelSkuMapping(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			productId: string;
			channel: string;
			channelSku: string;
			externalSku?: string;
			actorId?: string;
		},
	) {
		return {
			data: this.pim.setChannelSkuMapping(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("channel-sku-mappings")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async listChannelSkuMappings(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("channel") channel?: string,
		@Query("productId") productId?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.pim.listChannelSkuMappings(
				orgId,
				{ channel, productId },
				{ page, pageSize },
			),
		};
	}

	// ── PIM-04: price lists + resolution ────────────────────────────

	@Post("price-lists")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async createPriceList(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			scope?: PriceScope;
			priority?: number;
			effectiveFrom?: number;
			effectiveTo?: number;
			entries: {
				sku: string;
				unitPrice: number;
				compareAtPrice?: number;
			}[];
			actorId?: string;
		},
	) {
		return {
			data: this.pim.createPriceList(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("price-lists")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async listPriceLists(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return { data: this.pim.listPriceLists(orgId, { page, pageSize }) };
	}

	@Get("price-lists/:listId")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async getPriceList(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("listId", new ParseUUIDPipe()) listId: string,
	) {
		return { data: this.pim.getPriceList(orgId, listId) };
	}

	@Patch("price-lists/:listId")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async updatePriceList(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("listId", new ParseUUIDPipe()) listId: string,
		@Body()
		body: {
			name?: string;
			scope?: PriceScope;
			priority?: number;
			effectiveFrom?: number;
			effectiveTo?: number;
			entries?: {
				sku: string;
				unitPrice: number;
				compareAtPrice?: number;
			}[];
			actorId?: string;
		},
	) {
		return {
			data: this.pim.updatePriceList(orgId, listId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Delete("price-lists/:listId")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async deletePriceList(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("listId", new ParseUUIDPipe()) listId: string,
	) {
		this.pim.deletePriceList(orgId, listId);
		return { data: { deleted: true } };
	}

	@Get("price-resolution")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async resolvePrice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("sku") sku: string,
		@Query("channel") channel?: string,
		@Query("branchId") branchId?: string,
		@Query("segmentId") segmentId?: string,
		@Query("at") at?: string,
	) {
		return {
			data: this.pim.resolvePrice(orgId, {
				sku,
				channel,
				branchId,
				segmentId,
				at: at === undefined ? undefined : Number(at),
			}),
		};
	}

	// ── PIM-05: channel rule sets + bulk publishing ─────────────────

	@Put("channel-rule-sets/:channel")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async upsertChannelRuleSet(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("channel") channel: string,
		@Body()
		body: {
			requiredFields?: PublishableField[];
			minMedia?: number;
			requiredAttributes?: string[];
			actorId?: string;
		},
	) {
		return {
			data: this.pim.upsertChannelRuleSet(orgId, channel, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("channel-rule-sets")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async listChannelRuleSets(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.pim.listChannelRuleSets(orgId) };
	}

	@Get("channel-rule-sets/:channel")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async getChannelRuleSet(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("channel") channel: string,
	) {
		return { data: this.pim.getChannelRuleSet(orgId, channel) };
	}

	@Post("publish-batches/preview")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async previewPublish(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: { items: { productId: string; sku: string; channel: string }[] },
	) {
		return { data: this.pim.previewPublish(orgId, body.items ?? []) };
	}

	@Post("publish-batches")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async createPublishBatch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			items: {
				productId: string;
				sku: string;
				channel: string;
				channelProfile?: {
					title?: string;
					shortDescription?: string;
					longDescription?: string;
					attributes?: Record<string, unknown>;
					media?: MediaReference[];
				};
			}[];
			actorId?: string;
		},
	) {
		return {
			data: this.pim.createPublishBatch(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("publish-batches")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async listPublishBatches(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return { data: this.pim.listPublishBatches(orgId, { page, pageSize }) };
	}

	@Get("publish-batches/:batchId")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async getPublishBatch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("batchId", new ParseUUIDPipe()) batchId: string,
	) {
		return { data: this.pim.getPublishBatch(orgId, batchId) };
	}

	@Post("publish-batches/:batchId/publish")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async publishBatch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("batchId", new ParseUUIDPipe()) batchId: string,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.pim.publishBatch(orgId, batchId, {
				actorId: body?.actorId,
			}),
		};
	}

	@Post("publish-batches/:batchId/resend")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async resendPublishBatch(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("batchId", new ParseUUIDPipe()) batchId: string,
		@Body() body: { productIds?: string[]; actorId?: string },
	) {
		return {
			data: this.pim.resendPublishBatch(orgId, batchId, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	// ── PIM-UP26: generated content, data quality, variants ─────────

	@Post("profiles/:profileId/generate-channel-content")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async generateChannelContent(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("profileId", new ParseUUIDPipe()) profileId: string,
		@Body() body: GenerateChannelContentInput & { actorId?: string },
	) {
		return {
			data: this.pim.generateChannelContent(orgId, profileId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("profiles/:profileId/data-quality")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async getDataQualityReport(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("profileId", new ParseUUIDPipe()) profileId: string,
		@Query("channels") channels?: string,
		@Query("sku") sku?: string,
		@Query("threshold") threshold?: string,
	) {
		return {
			data: this.pim.getDataQualityReport(orgId, profileId, {
				channels: channels ? channels.split(",") : undefined,
				sku,
				threshold:
					threshold === undefined ? undefined : Number(threshold),
			}),
		};
	}

	@Post("variants")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async upsertProductVariant(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ProductVariantInput & { actorId?: string },
	) {
		return {
			data: this.pim.upsertProductVariant(orgId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Get("variants")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async listProductVariants(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("productId") productId?: string,
		@Query("kind") kind?: ProductVariantKind,
		@Query("status") status?: ProductVariantStatus,
	) {
		return {
			data: this.pim.listProductVariants(orgId, {
				productId,
				kind,
				status,
			}),
		};
	}

	@Get("variants/:variantId")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async getProductVariant(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("variantId", new ParseUUIDPipe()) variantId: string,
	) {
		return { data: this.pim.getProductVariant(orgId, variantId) };
	}

	@Post("variants/:variantId/sync")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.manage")
	async syncVariantToChannels(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("variantId", new ParseUUIDPipe()) variantId: string,
		@Body()
		body: {
			channels: string[];
			channelSkuPrefix?: string;
			actorId?: string;
		},
	) {
		return {
			data: this.pim.syncVariantToChannels(orgId, variantId, body, {
				actorId: body.actorId,
			}),
		};
	}

	@Post("variants/:variantId/convert-quantity")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async convertVariantQuantity(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("variantId", new ParseUUIDPipe()) variantId: string,
		@Body() body: { quantity: number; fromUnit: string; toUnit: string },
	) {
		return {
			data: this.pim.convertVariantQuantity(orgId, variantId, body),
		};
	}

	@Get("variants/:variantId/price")
	@SetMetadata(PRODUCT_PIM_PERMISSION, "product-pim.read")
	async estimateVariantPrice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("variantId", new ParseUUIDPipe()) variantId: string,
		@Query("channel") channel?: string,
	) {
		return {
			data: this.pim.estimateVariantPrice(orgId, variantId, { channel }),
		};
	}
}
