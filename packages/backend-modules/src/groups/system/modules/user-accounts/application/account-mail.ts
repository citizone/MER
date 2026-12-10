/**
 * Account mail delivery seam, mirroring the debt-reminder notifier
 * seam of finance-receivables and the OCR adapter seam of the AI
 * copilot: the user-accounts service renders and issues one-time
 * tokens; actual email delivery is plugged in behind this interface
 * at pilot time (SMTP / provider).
 *
 * The raw reset token exists ONLY inside a message handed to this
 * seam — it is never stored on the account record (only its SHA-256
 * hash is) and never appears in an API response.
 */
export interface AccountMailMessage {
	kind: "password-reset";
	/** Recipient email address (the account's own address). */
	to: string;
	displayName: string;
	/** Raw one-time token, delivered to the mailbox owner only. */
	resetToken: string;
	/** Epoch ms after which the token is refused. */
	expiresAt: number;
}

export interface AccountMailSendResult {
	delivered: boolean;
	detail?: string;
}

export interface AccountOtpMessage {
	kind: "login-otp" | "device-change-otp";
	to: string;
	displayName: string;
	/** Raw one-time OTP code, delivered to the mailbox owner only. */
	otpCode: string;
	expiresAt: number;
}

export interface AccountMailer {
	send(message: AccountMailMessage): AccountMailSendResult;
	/** USR-UP26 OTP delivery; optional so existing mailers keep working. */
	sendOtp?(message: AccountOtpMessage): AccountMailSendResult;
}

/**
 * Deterministic mock mailer: every message is "delivered" in memory
 * and nothing leaves the process. This in-memory outbox is the dev /
 * test surface for the reset flow until a real provider is wired at
 * pilot — the same role MockDebtReminderNotifier plays for reminders.
 */
export class MockAccountMailer implements AccountMailer {
	readonly sent: AccountMailMessage[] = [];
	readonly sentOtp: AccountOtpMessage[] = [];

	send(message: AccountMailMessage): AccountMailSendResult {
		this.sent.push(message);
		return { delivered: true, detail: "mock-delivered" };
	}

	sendOtp(message: AccountOtpMessage): AccountMailSendResult {
		this.sentOtp.push(message);
		return { delivered: true, detail: "mock-delivered" };
	}
}
