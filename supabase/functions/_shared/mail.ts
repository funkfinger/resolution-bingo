/**
 * The settings for sending a plain-text email over SMTP, and the shape of
 * the thing that sends it. The sending itself is a mail library, given to a
 * handler by its `index.ts` (the Edge runtime loads it; the tests pass a fake).
 */
import type { Env } from './apple.ts';

export type MailConfig = {
  hostname: string;
  /** Not 25 or 587: the Edge runtime does not let those out. 465 and 2587 work. */
  port: number;
  username: string;
  password: string;
  /** An address the mail service lets this account send as. */
  from: string;
  to: string;
};

export type Email = { subject: string; text: string };

/** Sends one email from `config.from` to `config.to`. Throws if it is not taken. */
export type SendMail = (config: MailConfig, email: Email) => Promise<void>;

/** The settings for sending, or null if any is missing or the port is no number. */
export function readMailConfig(env: Env): MailConfig | null {
  const hostname = env('SMTP_HOSTNAME');
  const port = Number(env('SMTP_PORT') || NaN);
  const username = env('SMTP_USERNAME');
  const password = env('SMTP_PASSWORD');
  const from = env('REPORT_EMAIL_FROM');
  const to = env('REPORT_EMAIL_TO');
  if (!hostname || !Number.isInteger(port) || !username || !password || !from || !to) return null;
  return { hostname, port, username, password, from, to };
}
