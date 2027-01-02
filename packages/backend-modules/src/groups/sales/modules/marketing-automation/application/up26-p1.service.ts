import type { AuditStore } from "@mer/backend-platform";
import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertEnum,
	assertNumber,
	assertString,
	getNumberSetting,
} from "@mer/backend-platform";
import type { MarketingAutomationService } from "./marketing-automation.service";
import type { Up26Store } from "../../../../system/modules/industry-packs/application/up26-p1.service";

/**
 * UP26 P1 (MKT): behaviour-triggered journeys, personalised offers
 * with incremental-revenue measurement, and one-place multi-channel
 * sending with de-duplication and consent enforcement. Actual sending
 * is a messaging seam: messages queue as
 * "awaiting-messaging-provider"; skipped/duplicate outcomes are final.
 */
const CHANNELS = ["sms", "email", "zalo", "push"] as const;
type Channel = (typeof CHANNELS)[number];

interface Journey {
	id: string;
	tenantId: string;
	name: string;
	trigger: string;
	steps: { delayHours: number; channel: Channel; template: string }[];
	status: "active" | "paused";
	createdAt: number;
}

interface Enrollment {
	id: string;
	tenantId: string;
	journeyId: string;
	customerId: string;
	consents: Partial<Record<Channel, boolean>>;
	currentStep: number;
	status: "active" | "completed" | "exited";
	enrolledAt: number;
	nextStepAt: number;
}

interface OutboundMessage {
	id: string;
	tenantId: string;
	customerId: string;
	channel: Channel;
	content: string;
	dedupeKey: string;
	status:
		| "awaiting-messaging-provider"
		| "skipped-no-consent"
		| "duplicate"
		| "sent"
		| "failed";
	createdAt: number;
}

interface PersonalOffer {
	id: string;
	tenantId: string;
	customerId: string;
	voucherCode: string;
	baselineRevenue: number;
	attributedRevenue: number;
	discountGranted: number;
	createdAt: number;
}

export class MarketingUp26Service {
	constructor(
		private readonly store: Up26Store,
		private readonly marketing: MarketingAutomationService,
		private readonly auditStore?: AuditStore,
	) {}
	private snapshot(value: unknown): Record<string, unknown> {
		if (!value || typeof value !== "object") return { value };
		const out: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(
			value as Record<string, unknown>,
		)) {
			if (
				[
					"tenantId",
					"createdAt",
					"updatedAt",
					"address",
					"name",
					"label",
					"message",
					"text",
					"body",
					"content",
					"caption",
					"note",
					"reason",
					"description",
					"secret",
					"token",
					"password",
					"apiKey",
					"keyHash",
					"webhookUrl",
					"qrPayload",
					"idempotencyKey",
					"dedupeKey",
				].includes(key)
			)
				continue;
			if (key === "phone" && typeof entry === "string") {
				out.phoneLast4 = entry.slice(-4);
				continue;
			}
			if (key === "email") {
				out.hasEmail = Boolean(entry);
				continue;
			}
			if (
				(key === "voucherCode" || key === "code") &&
				typeof entry === "string"
			) {
				out[`${key}Last4`] = entry.slice(-4);
				continue;
			}
			if (key === "steps" && Array.isArray(entry)) {
				out.steps = entry.map((step) => {
					const { template, ...rest } = step as Record<
						string,
						unknown
					>;
					return {
						...rest,
						templateLength:
							typeof template === "string" ? template.length : 0,
					};
				});
				continue;
			}
			if (key === "payload" && entry && typeof entry === "object") {
				out.payloadKeys = Object.keys(entry as Record<string, unknown>);
				continue;
			}
			out[key] = entry;
		}
		return out;
	}

	private audit(
		tenantId: string,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
		actorId?: string,
	): void {
		this.auditStore?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: actorId ?? "",
			action,
			objectType: "marketing-automation",
			objectId,
			module: "marketing-automation",
			result,
			before,
			after,
		});
	}

	createJourney(
		tenantId: string,
		input: {
			name: string;
			trigger: string;
			steps: { delayHours: number; channel: string; template: string }[];
		},
	) {
		if (!Array.isArray(input.steps) || input.steps.length === 0)
			throw new ApiError(
				"JOURNEY_STEPS_REQUIRED",
				"The journey needs at least one step",
				400,
			);
		const journey: Journey = {
			id: randomUUID(),
			tenantId,
			name: assertString(input.name, "name"),
			trigger: assertEnum(input.trigger, "trigger", [
				"cart-abandoned",
				"first-purchase",
				"inactive-30d",
				"birthday",
				"order-delivered",
			] as const),
			steps: input.steps.map((step) => ({
				delayHours: assertNumber(
					step.delayHours,
					"steps[].delayHours",
					{
						min: 0,
						max: 24 * 90,
					},
				),
				channel: assertEnum(step.channel, "steps[].channel", CHANNELS),
				template: assertString(step.template, "steps[].template"),
			})),
			status: "active",
			createdAt: Date.now(),
		};
		this.store.up26Insert(tenantId, "journeys", journey);
		this.audit(
			tenantId,
			"marketing-automation.journey-created",
			journey.id,
			this.snapshot(journey),
		);
		return journey;
	}

	listJourneys(tenantId: string) {
		return this.store.up26List<Journey>(tenantId, "journeys");
	}

	/** Behaviour event entry point: enrolls the customer once per journey. */
	triggerJourney(
		tenantId: string,
		input: {
			trigger: string;
			customerId: string;
			consents?: Partial<Record<Channel, boolean>>;
			at?: number;
		},
	) {
		const customerId = assertString(input.customerId, "customerId");
		const at = input.at ?? Date.now();
		const enrollments: Enrollment[] = [];
		for (const journey of this.listJourneys(tenantId).filter(
			(entry) =>
				entry.trigger === input.trigger && entry.status === "active",
		)) {
			const already = this.enrollments(tenantId).some(
				(entry) =>
					entry.journeyId === journey.id &&
					entry.customerId === customerId &&
					entry.status === "active",
			);
			if (already) continue;
			const enrollment: Enrollment = {
				id: randomUUID(),
				tenantId,
				journeyId: journey.id,
				customerId,
				consents: input.consents ?? {},
				currentStep: 0,
				status: "active",
				enrolledAt: at,
				nextStepAt:
					at +
					(journey.steps[0] as Journey["steps"][number]).delayHours *
						3600000,
			};
			this.store.up26Insert(tenantId, "journey-enrollments", enrollment);
			this.audit(
				tenantId,
				"marketing-automation.journey-enrolled",
				enrollment.id,
				this.snapshot(enrollment),
				{
					journeyId: journey.id,
					trigger: journey.trigger,
					status: journey.status,
				},
			);
			enrollments.push(enrollment);
		}
		return {
			trigger: input.trigger,
			customerId,
			enrolled: enrollments.length,
			enrollments,
		};
	}

	/** Advances due journey steps into the de-duplicated send queue. */
	runDueSteps(tenantId: string, at = Date.now()) {
		const journeys = new Map(
			this.listJourneys(tenantId).map((j) => [j.id, j]),
		);
		const messages: OutboundMessage[] = [];
		for (const enrollment of this.enrollments(tenantId)) {
			if (enrollment.status !== "active" || enrollment.nextStepAt > at)
				continue;
			const journey = journeys.get(enrollment.journeyId);
			if (!journey || journey.status !== "active") continue;
			const step = journey.steps[enrollment.currentStep];
			const beforeEnrollment = this.snapshot(enrollment);
			if (!step) {
				enrollment.status = "completed";
				this.store.up26Update(
					tenantId,
					"journey-enrollments",
					enrollment,
				);
				this.audit(
					tenantId,
					"marketing-automation.journey-step-advanced",
					enrollment.id,
					this.snapshot(enrollment),
					beforeEnrollment,
				);
				continue;
			}
			messages.push(
				this.queueMessage(tenantId, {
					customerId: enrollment.customerId,
					channel: step.channel,
					content: step.template,
					dedupeKey: `${enrollment.id}:${enrollment.currentStep}`,
					consent: enrollment.consents[step.channel] === true,
				}),
			);
			enrollment.currentStep += 1;
			if (enrollment.currentStep >= journey.steps.length)
				enrollment.status = "completed";
			else
				enrollment.nextStepAt =
					at +
					(
						journey.steps[
							enrollment.currentStep
						] as Journey["steps"][number]
					).delayHours *
						3600000;
			this.store.up26Update(tenantId, "journey-enrollments", enrollment);
			this.audit(
				tenantId,
				"marketing-automation.journey-step-advanced",
				enrollment.id,
				this.snapshot(enrollment),
				beforeEnrollment,
			);
		}
		return {
			processed: messages.length,
			queued: messages.filter(
				(m) => m.status === "awaiting-messaging-provider",
			).length,
			skippedNoConsent: messages.filter(
				(m) => m.status === "skipped-no-consent",
			).length,
			messages,
		};
	}

	/** One-place multi-channel send with consent + de-duplication. */
	dispatchMultiChannel(
		tenantId: string,
		input: {
			customerId: string;
			channels: string[];
			content: string;
			dedupeKey: string;
			consents?: Partial<Record<Channel, boolean>>;
		},
	) {
		const customerId = assertString(input.customerId, "customerId");
		const content = assertString(input.content, "content");
		const dedupeKey = assertString(input.dedupeKey, "dedupeKey");
		if (!Array.isArray(input.channels) || input.channels.length === 0)
			throw new ApiError(
				"CHANNELS_REQUIRED",
				"Required: at least one sending channel",
				400,
			);
		const messages = [...new Set(input.channels)].map((channel) =>
			this.queueMessage(tenantId, {
				customerId,
				channel: assertEnum(channel, "channels[]", CHANNELS),
				content,
				dedupeKey: `${dedupeKey}:${channel}`,
				consent: input.consents?.[channel as Channel] === true,
			}),
		);
		return { customerId, messages };
	}

	listMessages(tenantId: string) {
		return this.store.up26List<OutboundMessage>(
			tenantId,
			"outbound-messages",
		);
	}

	/** Personalised one-customer voucher through the real voucher engine. */
	createPersonalOffer(
		tenantId: string,
		input: {
			customerId: string;
			percentOff: number;
			maxDiscount?: number;
			baselineRevenue?: number;
			validDays?: number;
		},
	) {
		const customerId = assertString(input.customerId, "customerId");
		const code = `P${customerId
			.replace(/[^a-zA-Z0-9]/g, "")
			.slice(-6)
			.toUpperCase()}${randomUUID().slice(0, 4).toUpperCase()}`;
		const voucher = this.marketing.createVoucher(tenantId, {
			code,
			discountKind: "percent",
			percentOff: assertNumber(input.percentOff, "percentOff", {
				min: 1,
				max: 90,
			}),
			maxDiscount: input.maxDiscount,
			maxUses: 1,
			perCustomerLimit: 1,
			endsAt:
				Date.now() +
				(input.validDays ??
					getNumberSetting(
						tenantId,
						"marketing.personalOfferValidDays",
						14,
					)) *
					24 *
					3600000,
		});
		const offer: PersonalOffer = {
			id: randomUUID(),
			tenantId,
			customerId,
			voucherCode: voucher.code,
			baselineRevenue: assertNumber(
				input.baselineRevenue ?? 0,
				"baselineRevenue",
				{
					min: 0,
					integer: true,
				},
			),
			attributedRevenue: 0,
			discountGranted: 0,
			createdAt: Date.now(),
		};
		this.store.up26Insert(tenantId, "personal-offers", offer);
		this.audit(
			tenantId,
			"marketing-automation.personal-offer-created",
			offer.id,
			{
				...this.snapshot(offer),
				voucherId: voucher.id,
				percentOff: input.percentOff,
				maxDiscount: input.maxDiscount,
			},
		);
		return { offer, voucher };
	}

	/** Records revenue attributed to an offer and reports the increment. */
	recordOfferRevenue(
		tenantId: string,
		offerId: string,
		input: { orderRevenue: number; discountGranted?: number },
	) {
		const offer = this.offers(tenantId).find(
			(entry) => entry.id === offerId,
		);
		if (!offer)
			throw new ApiError("OFFER_NOT_FOUND", "Not found: offer", 404);
		const beforeOffer = this.snapshot(offer);
		offer.attributedRevenue += assertNumber(
			input.orderRevenue,
			"orderRevenue",
			{
				min: 0,
				integer: true,
			},
		);
		offer.discountGranted += assertNumber(
			input.discountGranted ?? 0,
			"discountGranted",
			{ min: 0, integer: true },
		);
		this.store.up26Update(tenantId, "personal-offers", offer);
		this.audit(
			tenantId,
			"marketing-automation.offer-revenue-recorded",
			offer.id,
			this.snapshot(offer),
			beforeOffer,
		);
		return this.offerReport(offer);
	}

	offerReport(offer: PersonalOffer) {
		const incrementalRevenue =
			offer.attributedRevenue - offer.baselineRevenue;
		return {
			...offer,
			incrementalRevenue,
			netIncremental: incrementalRevenue - offer.discountGranted,
		};
	}

	listOffers(tenantId: string) {
		return this.offers(tenantId).map((offer) => this.offerReport(offer));
	}

	private queueMessage(
		tenantId: string,
		input: {
			customerId: string;
			channel: Channel;
			content: string;
			dedupeKey: string;
			consent: boolean;
		},
	): OutboundMessage {
		const duplicate = this.listMessages(tenantId).some(
			(message) =>
				message.customerId === input.customerId &&
				message.dedupeKey === input.dedupeKey &&
				message.status !== "duplicate",
		);
		const message: OutboundMessage = {
			id: randomUUID(),
			tenantId,
			customerId: input.customerId,
			channel: input.channel,
			content: input.content,
			dedupeKey: input.dedupeKey,
			status: duplicate
				? "duplicate"
				: input.consent
					? "awaiting-messaging-provider"
					: "skipped-no-consent",
			createdAt: Date.now(),
		};
		this.store.up26Insert(tenantId, "outbound-messages", message);
		this.audit(
			tenantId,
			"marketing-automation.message-queued",
			message.id,
			{
				...this.snapshot(message),
				contentLength: message.content.length,
				consent: input.consent,
			},
			undefined,
			message.status === "awaiting-messaging-provider"
				? "allowed"
				: "denied",
		);
		return message;
	}

	private enrollments(tenantId: string) {
		return this.store.up26List<Enrollment>(tenantId, "journey-enrollments");
	}

	private offers(tenantId: string) {
		return this.store.up26List<PersonalOffer>(tenantId, "personal-offers");
	}
}
