// The Edge runtime's entry point. What it does is in handler.ts, which the
// project's tests cover; this file plugs it in and hands it the mail library.
// Deno fetches this when the function is deployed; it is not in package.json.
// eslint-disable-next-line import/no-unresolved
import nodemailer from 'npm:nodemailer@^9';

import { handle } from './handler.ts';

Deno.serve((request) =>
  handle(request, (name) => Deno.env.get(name), fetch, async (config, email) => {
    const transport = nodemailer.createTransport({
      host: config.hostname,
      port: config.port,
      // 465 is TLS from the first byte; other ports start plain and upgrade.
      secure: config.port === 465,
      auth: { user: config.username, pass: config.password },
    });
    await transport.sendMail({ from: config.from, to: config.to, ...email });
  }),
);
