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
import { BarcodeLabelService } from "../../application/barcode-label.service";
import { CATALOG_INVENTORY_PERMISSION } from "./permission";

/**
 * Barcode label API (INV-BARCODE-01): label templates, bulk print
 * jobs rendered to deterministic ZPL payloads, and scan lookup.
 * Shares the inventory base path and permissions with the stock API.
 */
@Controller({ path: "orgs/:orgId/inventory", version: "1" })
export class BarcodeLabelController {
	constructor(
		@Inject(BarcodeLabelService)
		private readonly labels: BarcodeLabelService,
	) {}

	@Post("label-templates")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
	async createTemplate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			name: string;
			widthMm: number;
			heightMm: number;
			showName?: boolean;
			showPrice?: boolean;
			showSku?: boolean;
			showExpiry?: boolean;
			defaultCopies?: number;
			actorId?: string;
		},
	) {
		return { data: this.labels.createTemplate(orgId, body) };
	}

	@Get("label-templates")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
	async listTemplates(@Param("orgId", new ParseUUIDPipe()) orgId: string) {
		return { data: this.labels.listTemplates(orgId) };
	}

	@Get("label-templates/:templateId")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
	async getTemplate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("templateId", new ParseUUIDPipe()) templateId: string,
	) {
		return { data: this.labels.getTemplate(orgId, templateId) };
	}

	@Patch("label-templates/:templateId")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
	async updateTemplate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("templateId", new ParseUUIDPipe()) templateId: string,
		@Body()
		body: Partial<{
			name: string;
			widthMm: number;
			heightMm: number;
			showName: boolean;
			showPrice: boolean;
			showSku: boolean;
			showExpiry: boolean;
			defaultCopies: number;
		}>,
	) {
		return { data: this.labels.updateTemplate(orgId, templateId, body) };
	}

	@Delete("label-templates/:templateId")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
	async deleteTemplate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("templateId", new ParseUUIDPipe()) templateId: string,
	) {
		this.labels.deleteTemplate(orgId, templateId);
		return { data: { deleted: true } };
	}

	@Post("label-print-jobs")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
	async createPrintJob(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body()
		body: {
			templateId: string;
			goodsReceiptId?: string;
			items: { sku: string; copies?: number }[];
			actorId?: string;
			correlationId?: string;
		},
	) {
		return { data: await this.labels.createPrintJob(orgId, body) };
	}

	@Get("label-print-jobs")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
	async listPrintJobs(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query("status") status?: string,
		@Query("page") page?: string,
		@Query("pageSize") pageSize?: string,
	) {
		return {
			data: this.labels.listPrintJobs(
				orgId,
				{
					status:
						status === "queued" || status === "printed"
							? status
							: undefined,
				},
				{ page, pageSize },
			),
		};
	}

	@Get("label-print-jobs/:jobId")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
	async getPrintJob(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("jobId", new ParseUUIDPipe()) jobId: string,
	) {
		return { data: this.labels.getPrintJob(orgId, jobId) };
	}

	@Post("label-print-jobs/:jobId/mark-printed")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.manage")
	async markPrintJobPrinted(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("jobId", new ParseUUIDPipe()) jobId: string,
	) {
		return { data: this.labels.markPrintJobPrinted(orgId, jobId) };
	}

	@Get("barcodes/:code")
	@SetMetadata(CATALOG_INVENTORY_PERMISSION, "catalog-inventory.read")
	async lookupBarcode(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("code") code: string,
	) {
		return { data: await this.labels.lookupBarcode(orgId, code) };
	}
}
