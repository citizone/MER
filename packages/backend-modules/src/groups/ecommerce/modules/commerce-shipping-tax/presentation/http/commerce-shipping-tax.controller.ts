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
	Query,
	SetMetadata,
} from "@nestjs/common";
import { CommerceShippingTaxService } from "../../application/commerce-shipping-tax.service";
import type {
	ShippingMethodInput,
	ShippingZoneInput,
	TaxClassInput,
} from "../../application/commerce-shipping-tax.service";
import type {
	ShippingQuoteInput,
	TaxCalculationInput,
} from "../../domain/commerce-shipping-tax";
import { COMMERCE_SHIPPING_TAX_PERMISSION } from "./permission";

type WithActor<T> = T & { actorId?: string };

/**
 * Commerce shipping & tax API (Botble-style shipping zones/methods and
 * tax classes). Admin CRUD plus the two checkout computations:
 * POST quote (available shipping methods + fees) and POST
 * tax/calculate (inclusive/exclusive tax). Literal routes are
 * declared before `:id` routes.
 */
@Controller({ path: "orgs/:orgId/commerce-shipping-tax", version: "1" })
export class CommerceShippingTaxController {
	constructor(
		@Inject(CommerceShippingTaxService)
		private readonly shippingTax: CommerceShippingTaxService,
	) {}

	@Get("dashboard")
	@SetMetadata(COMMERCE_SHIPPING_TAX_PERMISSION, "commerce-shipping-tax.read")
	async dashboard(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.shippingTax.dashboard(orgId) };
	}

	@Post("quote")
	@SetMetadata(COMMERCE_SHIPPING_TAX_PERMISSION, "commerce-shipping-tax.read")
	async quote(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: ShippingQuoteInput,
	) {
		return {
			data: this.shippingTax.quoteShipping(
				orgId,
				body ?? ({} as ShippingQuoteInput),
			),
		};
	}

	@Post("tax/calculate")
	@SetMetadata(COMMERCE_SHIPPING_TAX_PERMISSION, "commerce-shipping-tax.read")
	async calculateTax(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: TaxCalculationInput,
	) {
		return {
			data: this.shippingTax.calculateTax(
				orgId,
				body ?? ({} as TaxCalculationInput),
			),
		};
	}

	// ── Zones ─────────────────────────────────────────────────────────

	@Post("zones")
	@SetMetadata(
		COMMERCE_SHIPPING_TAX_PERMISSION,
		"commerce-shipping-tax.manage",
	)
	async createZone(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: WithActor<ShippingZoneInput>,
	) {
		return {
			data: this.shippingTax.createZone(
				orgId,
				body ?? ({} as ShippingZoneInput),
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Get("zones")
	@SetMetadata(COMMERCE_SHIPPING_TAX_PERMISSION, "commerce-shipping-tax.read")
	async listZones(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("search") search?: string,
	) {
		return { data: this.shippingTax.listZones(orgId, { search }) };
	}

	@Get("zones/:id")
	@SetMetadata(COMMERCE_SHIPPING_TAX_PERMISSION, "commerce-shipping-tax.read")
	async getZone(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.shippingTax.getZone(orgId, id) };
	}

	@Patch("zones/:id")
	@SetMetadata(
		COMMERCE_SHIPPING_TAX_PERMISSION,
		"commerce-shipping-tax.manage",
	)
	async updateZone(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: WithActor<Partial<ShippingZoneInput>>,
	) {
		return {
			data: this.shippingTax.updateZone(orgId, id, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("zones/:id")
	@SetMetadata(
		COMMERCE_SHIPPING_TAX_PERMISSION,
		"commerce-shipping-tax.manage",
	)
	async deleteZone(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.shippingTax.deleteZone(orgId, id) };
	}

	// ── Methods ───────────────────────────────────────────────────────

	@Post("methods")
	@SetMetadata(
		COMMERCE_SHIPPING_TAX_PERMISSION,
		"commerce-shipping-tax.manage",
	)
	async createMethod(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: WithActor<ShippingMethodInput>,
	) {
		return {
			data: this.shippingTax.createMethod(
				orgId,
				body ?? ({} as ShippingMethodInput),
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Get("methods")
	@SetMetadata(COMMERCE_SHIPPING_TAX_PERMISSION, "commerce-shipping-tax.read")
	async listMethods(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("search") search?: string,
		@Query("zoneId") zoneId?: string,
	) {
		return {
			data: this.shippingTax.listMethods(orgId, { search, zoneId }),
		};
	}

	@Get("methods/:id")
	@SetMetadata(COMMERCE_SHIPPING_TAX_PERMISSION, "commerce-shipping-tax.read")
	async getMethod(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.shippingTax.getMethod(orgId, id) };
	}

	@Patch("methods/:id")
	@SetMetadata(
		COMMERCE_SHIPPING_TAX_PERMISSION,
		"commerce-shipping-tax.manage",
	)
	async updateMethod(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: WithActor<Partial<ShippingMethodInput>>,
	) {
		return {
			data: this.shippingTax.updateMethod(orgId, id, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("methods/:id")
	@SetMetadata(
		COMMERCE_SHIPPING_TAX_PERMISSION,
		"commerce-shipping-tax.manage",
	)
	async deleteMethod(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.shippingTax.deleteMethod(orgId, id) };
	}

	// ── Tax classes ───────────────────────────────────────────────────

	@Post("tax-classes")
	@SetMetadata(
		COMMERCE_SHIPPING_TAX_PERMISSION,
		"commerce-shipping-tax.manage",
	)
	async createTaxClass(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: WithActor<TaxClassInput>,
	) {
		return {
			data: this.shippingTax.createTaxClass(
				orgId,
				body ?? ({} as TaxClassInput),
				{
					actorId: body?.actorId,
				},
			),
		};
	}

	@Get("tax-classes")
	@SetMetadata(COMMERCE_SHIPPING_TAX_PERMISSION, "commerce-shipping-tax.read")
	async listTaxClasses(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("search") search?: string,
	) {
		return { data: this.shippingTax.listTaxClasses(orgId, { search }) };
	}

	@Get("tax-classes/:id")
	@SetMetadata(COMMERCE_SHIPPING_TAX_PERMISSION, "commerce-shipping-tax.read")
	async getTaxClass(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.shippingTax.getTaxClass(orgId, id) };
	}

	@Patch("tax-classes/:id")
	@SetMetadata(
		COMMERCE_SHIPPING_TAX_PERMISSION,
		"commerce-shipping-tax.manage",
	)
	async updateTaxClass(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
		@Body() body: WithActor<Partial<TaxClassInput>>,
	) {
		return {
			data: this.shippingTax.updateTaxClass(orgId, id, body ?? {}, {
				actorId: body?.actorId,
			}),
		};
	}

	@Delete("tax-classes/:id")
	@SetMetadata(
		COMMERCE_SHIPPING_TAX_PERMISSION,
		"commerce-shipping-tax.manage",
	)
	async deleteTaxClass(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("id") id: string,
	) {
		return { data: this.shippingTax.deleteTaxClass(orgId, id) };
	}
}
