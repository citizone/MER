import type { WinbackChannel } from "../domain/customer"

export interface WinbackSendInput {
	channel: WinbackChannel
	/** CRM customer id the winback message goes to. */
	customerId: string
	message: string
}

export interface WinbackSendResult {
	delivered: boolean
	detail?: string
}

/**
 * Delivery seam for winback outreach (CRM-WINBACK-01), mirroring the
 * FIN-REMIND-01 debt-reminder notifier seam: the campaign engine
 * segments, renders and logs; actual SMS/email/Zalo delivery is
 * plugged in behind this interface at pilot time.
 */
export interface WinbackNotifier {
	send(input: WinbackSendInput): WinbackSendResult
}

/**
 * Deterministic mock sender: every outreach is "delivered" in memory
 * and nothing leaves the process. Used until a real provider is
 * wired at pilot.
 */
export class MockWinbackNotifier implements WinbackNotifier {
	readonly sent: WinbackSendInput[] = []

	send(input: WinbackSendInput): WinbackSendResult {
		this.sent.push(input)
		return { delivered: true, detail: "mock-delivered" }
	}
}
