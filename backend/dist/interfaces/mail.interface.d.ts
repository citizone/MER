import { EmailTemplate } from "@constants/mail";
export interface IEmailData {
    to: string;
    template: EmailTemplate;
    subject?: string;
    data?: Record<string, any>;
}
