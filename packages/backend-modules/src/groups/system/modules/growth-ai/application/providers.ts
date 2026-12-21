import { createHash } from "node:crypto";
import { matchesSearch } from "@mer/backend-platform/src/text-normalize";
import type { InboxIntent } from "../domain/engagement";

/**
 * Provider seams for growth-ai (GRW-NC01).
 *
 * Every external AI/payment capability sits behind one of these
 * adapter interfaces, and the bundled implementations are
 * DETERMINISTIC MOCKS — the same pattern as the ai-copilot OCR seam
 * and the platform-seo SearchProvider seam. They exist so the whole
 * module (registry, metering, approval frame, safety policy, host
 * execution, tests) is real and verifiable today; a production
 * deployment swaps the adapter for a real model/payment provider
 * without changing any host module's API. Adapter outputs are
 * deterministic functions of their inputs: same input, same output.
 */

/** Rough token estimate used for usage metering at the seam. */
export function estimateTokens(text: string): number {
	return Math.max(1, Math.ceil(text.length / 4));
}

// ── Inbox classification + reply drafting (GRW-03) ──────────────────

export interface InboxClassification {
	intent: InboxIntent;
	confidence: number;
	sensitive: boolean;
}

export interface InboxAiAdapter {
	readonly name: string;
	classify(text: string): InboxClassification;
	draftReply(
		intent: InboxIntent,
		context: { productName?: string; shopName?: string },
	): string;
}

const INTENT_KEYWORDS: {
	intent: InboxIntent;
	words: string[];
	confidence: number;
}[] = [
	{
		intent: "complaint",
		words: [
			"khiếu nại",
			"hỏng",
			"bị lỗi",
			"hoàn tiền",
			"đổi trả",
			"kém chất lượng",
			"refund",
			"broken",
		],
		confidence: 0.9,
	},
	{
		intent: "price-ask",
		words: [
			"giá",
			"bao nhiêu",
			"giảm",
			"khuyến mãi",
			"discount",
			"price",
			"sale",
		],
		confidence: 0.88,
	},
	{
		intent: "order-intent",
		words: ["đặt hàng", "mua", "chốt đơn", "lấy", "order", "buy"],
		confidence: 0.86,
	},
	{
		intent: "shipping-ask",
		words: [
			"giao hàng",
			"ship",
			"vận chuyển",
			"bao lâu tới",
			"shipping",
			"delivery",
		],
		confidence: 0.84,
	},
	{
		intent: "greeting",
		words: ["xin chào", "chào shop", "hello", "hi shop", "alo"],
		confidence: 0.8,
	},
];

/**
 * Keyword-based deterministic classifier seam. Complaints are always
 * sensitive; price questions that ask for a discount are sensitive
 * too (an abnormal price promise must never leave the shop without
 * a human — GRW-03 acceptance).
 */
export class DeterministicMockInboxAdapter implements InboxAiAdapter {
	readonly name = "deterministic-mock-inbox";

	classify(text: string): InboxClassification {
		for (const entry of INTENT_KEYWORDS) {
			const hit = entry.words.find((word) => matchesSearch(word, text));
			if (!hit) continue;
			const sensitive =
				entry.intent === "complaint" ||
				(entry.intent === "price-ask" &&
					(matchesSearch("giảm", text) || matchesSearch("discount", text)));
			return {
				intent: entry.intent,
				confidence: entry.confidence,
				sensitive,
			};
		}
		return { intent: "other", confidence: 0.55, sensitive: false };
	}

	draftReply(
		intent: InboxIntent,
		context: { productName?: string; shopName?: string },
	): string {
		const shop = context.shopName ?? "Shop";
		const product = context.productName ?? "sản phẩm";
		switch (intent) {
			case "price-ask":
				return `${shop} cảm ơn bạn đã quan tâm ${product}. Giá và ưu đãi hiện tại sẽ được shop xác nhận ngay cho bạn trong giây lát ạ.`;
			case "order-intent":
				return `${shop} cảm ơn bạn! Shop soạn sẵn đơn ${product} cho bạn, bạn kiểm tra giúp shop thông tin nhận hàng nhé.`;
			case "complaint":
				return `${shop} rất xin lỗi về trải nghiệm chưa tốt với ${product}. Shop đã ghi nhận và sẽ kiểm tra, phản hồi hướng xử lý cho bạn ngay ạ.`;
			case "shipping-ask":
				return `${shop} sẽ kiểm tra thời gian giao dự kiến cho đơn của bạn và báo lại ngay ạ.`;
			case "greeting":
				return `Xin chào bạn, ${shop} có thể hỗ trợ gì cho bạn hôm nay ạ?`;
			default:
				return `${shop} đã nhận được tin nhắn của bạn và sẽ phản hồi sớm nhất ạ.`;
		}
	}
}

// ── Natural-language command parsing (GRW-02) ───────────────────────

export interface ParsedCommand {
	/** "purchase-order" is the only executable command in this seam. */
	kind: "purchase-order" | "unknown";
	sku?: string;
	quantity?: number;
	/** Free-text supplier hint ("từ nhà cung cấp X"), when present. */
	supplierHint?: string;
	/** Fields the parser could not determine — never guessed. */
	missing: string[];
}

export interface NlCommandAdapter {
	readonly name: string;
	parse(text: string): ParsedCommand;
}

/**
 * Rule-based Vietnamese command parser seam. It recognises purchase
 * commands of the shape "nhập <số lượng> <SKU> [từ nhà cung cấp X]"
 * / "đặt hàng nhập ...". Anything it cannot determine lands in
 * `missing` and the caller asks the user instead of guessing
 * (GRW-02 acceptance: ambiguous commands are clarified, never
 * executed on a guess).
 */
export class DeterministicMockNlAdapter implements NlCommandAdapter {
	readonly name = "deterministic-mock-nl";

	parse(text: string): ParsedCommand {
		const lower = text.toLowerCase();
		const isPurchase =
			matchesSearch("nhập", text) ||
			matchesSearch("đặt hàng", text) ||
			matchesSearch("mua thêm", text);
		if (!isPurchase) {
			return { kind: "unknown", missing: ["intent"] };
		}
		const missing: string[] = [];
		const quantityMatch = lower.match(
			/(\d+)\s*(cái|chiếc|hộp|thùng|kg|đơn vị)?\s+([a-z0-9][a-z0-9_-]*)/,
		);
		let quantity: number | undefined;
		let sku: string | undefined;
		if (quantityMatch) {
			quantity = parseInt(quantityMatch[1] ?? "0", 10);
			sku = quantityMatch[3]?.toUpperCase();
		} else {
			const skuMatch = lower.match(/\b([a-z]{2,}[-_]?\d[\w-]*)\b/);
			if (skuMatch) sku = skuMatch[1]?.toUpperCase();
		}
		if (!sku) missing.push("sku");
		if (quantity === undefined || quantity <= 0) missing.push("quantity");
		const supplierMatch = text.match(/từ\s+(?:nhà cung cấp|ncc)\s+(.+)$/i);
		return {
			kind: "purchase-order",
			sku,
			quantity,
			supplierHint: supplierMatch?.[1]?.trim(),
			missing,
		};
	}
}

// ── Social content variants (GRW-13) ────────────────────────────────

export interface ContentVariantDraft {
	title: string;
	caption: string;
}

export interface ContentAdapter {
	readonly name: string;
	variants(
		input: { title: string; sku: string; channel: string },
		count: number,
	): ContentVariantDraft[];
}

/** Template-based deterministic content seam (GRW-13). */
export class DeterministicMockContentAdapter implements ContentAdapter {
	readonly name = "deterministic-mock-content";

	variants(
		input: { title: string; sku: string; channel: string },
		count: number,
	): ContentVariantDraft[] {
		const frames: [string, string][] = [
			[
				`🔴 LIVE: ${input.title}`,
				`Đang live trên ${input.channel}: ${input.title} (${input.sku}) — chốt đơn ngay trong phiên để nhận ưu đãi hôm nay!`,
			],
			[
				`${input.title} — giá tốt trong hôm nay`,
				`${input.title} (${input.sku}) đang có giá tốt nhất hôm nay. Xem ngay trên ${input.channel} bạn nhé!`,
			],
			[
				`Giới thiệu: ${input.title}`,
				`Cùng khám phá ${input.title} (${input.sku}) — chi tiết và cách chọn đúng nhu cầu của bạn, xem trên ${input.channel}.`,
			],
			[
				`${input.title} — hỏi đáp nhanh`,
				`Bạn hỏi shop đáp: mọi thắc mắc về ${input.title} (${input.sku}) được giải đáp ngay trên ${input.channel}.`,
			],
			[
				`Ưu đãi cuối ngày: ${input.title}`,
				`Chỉ còn ít suất ưu đãi cho ${input.title} (${input.sku}) trên ${input.channel} — đừng bỏ lỡ!`,
			],
		];
		return frames
			.slice(0, Math.max(1, Math.min(count, frames.length)))
			.map(([title, caption]) => ({ title, caption }));
	}
}

// ── Payments (GRW-14) ───────────────────────────────────────────────

export interface PaymentAdapter {
	readonly name: string;
	/** Opaque scan payload for one order's dynamic QR. */
	qrPayload(input: {
		intentId: string;
		orderId: string;
		amount: number;
	}): string;
	/** Monthly financing rate the seam quotes (e.g. 0.015 = 1.5%/mo). */
	monthlyRate: number;
}

/**
 * Deterministic payment seam (GRW-14): the QR payload is an opaque
 * reference string (order + amount + checksum) — it carries no card
 * data, and the module rejects card fields at its API boundary.
 */
export class DeterministicMockPaymentAdapter implements PaymentAdapter {
	readonly name = "deterministic-mock-pay";
	readonly monthlyRate = 0.015;

	qrPayload(input: {
		intentId: string;
		orderId: string;
		amount: number;
	}): string {
		const checksum = createHash("sha256")
			.update(`${input.intentId}|${input.orderId}|${input.amount}`)
			.digest("hex")
			.slice(0, 10);
		return `MERPAY|${input.orderId}|${input.amount}|${checksum}`;
	}
}
