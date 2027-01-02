import { mockProvidersAllowed } from "@mer/backend-platform";

import type { DebtReminderChannel } from "../domain/finance-receivables";

export interface DebtReminderSendInput {
	channel: DebtReminderChannel;
	/** Customer (receivable) or supplier (payable) being reminded. */
	counterpartyId: string;
	message: string;
}

export interface DebtReminderSendResult {
	delivered: boolean;
	detail?: string;
}

/**
 * Delivery seam for debt reminders (FIN-REMIND-01), mirroring the
 * OCR adapter seam of the AI copilot: the reminder engine renders,
 * schedules and logs; actual SMS/email/Zalo delivery is plugged in
 * behind this interface at pilot time.
 */
export interface DebtReminderNotifier {
	send(input: DebtReminderSendInput): DebtReminderSendResult;
}

/**
 * Deterministic mock sender: every reminder is "delivered" in
 * memory and nothing leaves the process. Used until a real provider
 * is wired at pilot.
 */
export class MockDebtReminderNotifier implements DebtReminderNotifier {
	readonly sent: DebtReminderSendInput[] = [];

	send(input: DebtReminderSendInput): DebtReminderSendResult {
		// Muse 009: in production a mock must not claim delivery.
		if (!mockProvidersAllowed()) {
			return {
				delivered: false,
				detail: "provider-not-configured",
			};
		}
		this.sent.push(input);
		return { delivered: true, detail: "mock-delivered" };
	}
}
