import { applyRate } from "@mer/backend-platform/src/core";
import type { AiDocumentType, ExtractedLine } from "../domain/ai-copilot";

/**
 * OCR adapter seam (AIC-02).
 *
 * The copilot never talks to an OCR engine directly: extraction goes
 * through this interface, so a real provider (cloud OCR / e-invoice
 * feed) can be dropped in at pilot time without touching the service.
 * The HTTP endpoint accepts the structured document payload that an
 * OCR pass would produce — lines, amounts, tax code — which keeps the
 * whole downstream flow (issue detection, proposal, approval) testable
 * today.
 *
 * The implementation shipped here is the deterministic mock adapter:
 * it normalizes the payload exactly the way a provider result would
 * be normalized (line amounts recomputed, per-line confidence scored
 * from how complete the line is) and does no I/O, no randomness and
 * no machine learning. It is a seam marker, not a real OCR engine.
 */
export interface OcrDocumentPayload {
	documentType: AiDocumentType;
	invoiceNumber?: string;
	supplierName?: string;
	supplierTaxCode?: string;
	/** Business date of the document, epoch milliseconds. */
	issueDate?: number;
	lines: {
		description: string;
		sku?: string;
		quantity: number;
		unitPrice: number;
		/** Amount as printed/extracted; recomputed when absent. */
		amount?: number;
	}[];
	/** VAT rate as a fraction (0.1 = 10%), when the document states one. */
	vatRate?: number;
	/** VAT amount as printed, used when no rate is stated. */
	vatAmount?: number;
	/** Grand total as printed on the document. */
	totalAmount?: number;
}

export interface OcrExtractionResult {
	lines: ExtractedLine[];
	vatAmount: number;
	/** Mean line confidence, 0..1. */
	confidence: number;
}

export interface DocumentExtractorAdapter {
	readonly name: string;
	extract(payload: OcrDocumentPayload): OcrExtractionResult;
}

/**
 * Deterministic stand-in for an OCR provider. Confidence is a pure
 * function of line completeness: a fully specified line (description,
 * SKU, quantity, price) scores 0.98; each missing piece lowers it, so
 * downstream low-confidence handling (AIC-08) can be exercised with
 * deliberately incomplete documents.
 */
export class DeterministicMockOcrAdapter implements DocumentExtractorAdapter {
	readonly name = "mock-ocr-adapter";

	extract(payload: OcrDocumentPayload): OcrExtractionResult {
		const lines: ExtractedLine[] = (payload.lines ?? []).map((line) => {
			const amount =
				line.amount ?? applyRate(line.quantity, line.unitPrice);
			let confidence = 0.98;
			if (!line.description || line.description.trim().length === 0)
				confidence -= 0.5;
			if (!line.sku) confidence -= 0.28;
			if (!(line.quantity > 0)) confidence -= 0.3;
			if (!(line.unitPrice >= 0)) confidence -= 0.2;
			return {
				description: line.description,
				sku: line.sku,
				quantity: line.quantity,
				unitPrice: line.unitPrice,
				amount,
				confidence: Math.max(0, Math.min(1, confidence)),
			};
		});
		const subtotal = lines.reduce((sum, line) => sum + line.amount, 0);
		const vatAmount =
			payload.vatRate !== undefined
				? applyRate(subtotal, payload.vatRate)
				: (payload.vatAmount ?? 0);
		const confidence =
			lines.length === 0
				? 0
				: lines.reduce((sum, line) => sum + line.confidence, 0) /
					lines.length;
		return { lines, vatAmount, confidence };
	}
}
