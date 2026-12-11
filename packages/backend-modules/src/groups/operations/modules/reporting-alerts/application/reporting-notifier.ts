import type { ReportChannel } from "../domain/reporting-alerts";

export interface ReportDeliveryInput {
	channel: ReportChannel;
	/** Recipient identifiers (user ids, emails or phone numbers). */
	recipients: string[];
	subject: string;
	/**
	 * Locale key (mer.system.notification.*) + {{v0}}.. params for the
	 * system-composed subject, so a delivery provider can render it in
	 * the recipient's language. `subject` stays the verbatim fallback;
	 * user-entered names inside params are never translated.
	 */
	subjectKey?: string;
	subjectParams?: Record<string, string | number>;
	body: string;
	/** Locale key + params for a system-composed body, when there is one. */
	bodyKey?: string;
	bodyParams?: Record<string, string | number>;
	/**
	 * Label locale keys for alert deliveries: params that name a
	 * metric/severity/rule carry these keys (never the raw technical
	 * token), so a provider renders them in the recipient's language
	 * before interpolating subject/body templates.
	 */
	metricKey?: string;
	severityKey?: string;
	ruleNameKey?: string;
}

export interface ReportDeliveryResult {
	delivered: boolean;
	detail?: string;
}

/**
 * Delivery seam for scheduled reports and alert notifications
 * (DATA-10 / DATA-11), mirroring the notifier seams of
 * finance-receivables (FIN-REMIND-01) and customer-crm winback:
 * the reporting engine renders, schedules and logs; actual
 * email/SMS/Zalo delivery is plugged in behind this interface at
 * pilot time.
 */
export interface ReportingNotifier {
	send(input: ReportDeliveryInput): ReportDeliveryResult;
}

/**
 * Deterministic mock sender: every delivery is recorded in memory
 * and nothing leaves the process. Used until a real provider is
 * wired at pilot.
 */
export class MockReportingNotifier implements ReportingNotifier {
	readonly sent: ReportDeliveryInput[] = [];

	send(input: ReportDeliveryInput): ReportDeliveryResult {
		this.sent.push(input);
		return { delivered: true, detail: "mock-delivered" };
	}
}
