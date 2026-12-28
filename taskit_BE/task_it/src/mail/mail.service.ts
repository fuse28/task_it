import { Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Sends mail over SMTP. Configure with SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS
 * and MAIL_FROM. Without SMTP_HOST nothing is sent: the message is logged instead,
 * so invitations can still be tested locally by copying the link from the console.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor() {
    const host = process.env.SMTP_HOST;
    if (host) {
      const port = Number(process.env.SMTP_PORT) || 587;
      this.transporter = createTransport({
        host,
        port,
        secure: port === 465,
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
      });
    }
  }

  get isConfigured(): boolean {
    return this.transporter !== null;
  }

  /** Returns true when the message was handed to the SMTP server. */
  async send(message: MailMessage): Promise<boolean> {
    if (!this.transporter) {
      this.logger.warn(
        `SMTP is not configured; email to ${message.to} was not sent.\n${message.text}`,
      );
      return false;
    }
    try {
      await this.transporter.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        ...message,
      });
      return true;
    } catch (error) {
      this.logger.error(
        `Failed to send email to ${message.to}: ${(error as Error).message}`,
      );
      return false;
    }
  }
}
