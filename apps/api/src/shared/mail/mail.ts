export const MAIL_SENDER = Symbol("MAIL_SENDER");

export type MailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export type MailSender = {
  send(message: MailMessage): Promise<void>;
};
