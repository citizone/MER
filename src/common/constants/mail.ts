export enum EmailTemplate {
  VERIFY_EMAIL = "verify-email",
  RESET_PASSWORD = "reset-password",
  WELCOME = "welcome",
  VERIFY_COMPANY_EMAIL = "verify-company-email",
}

export const EMAIL_SUBJECTS = {
  [EmailTemplate.VERIFY_EMAIL]: "Verify Your Email",
  [EmailTemplate.RESET_PASSWORD]: "Reset Your Password",
  [EmailTemplate.WELCOME]: "Welcome to Zocular",
  [EmailTemplate.VERIFY_COMPANY_EMAIL]: "Verify Your Company Email",
};
