import type { Email, MailConfig } from '../_shared/mail';
import { SUPABASE, env, fakeNetwork, request } from '../_shared/testing';
import { type Report, emailFor, handle } from './handler';

const SERVER_KEY = 'server-key';
const SECRET = 'smtp-password';
const settings = {
  SUPABASE_SERVICE_ROLE_KEY: SERVER_KEY,
  SMTP_HOSTNAME: 'smtp.mail.example',
  SMTP_PORT: '465',
  SMTP_USERNAME: 'mailer',
  SMTP_PASSWORD: SECRET,
  REPORT_EMAIL_FROM: 'reports@funkfinger.example',
  REPORT_EMAIL_TO: 'me@funkfinger.example',
};

/** A mail service that takes everything, or refuses from the nth email on. */
const postbox = (refuseFrom = Infinity) => {
  const sent: { config: MailConfig; email: Email }[] = [];
  const send = jest.fn(async (config: MailConfig, email: Email) => {
    if (sent.length + 1 >= refuseFrom) throw new Error('The mail service refused');
    sent.push({ config, email });
  });
  return { sent, send };
};

const report = (extra: Partial<Report> = {}): Report => ({
  reporter: 'aaaaaaaa-0000-4000-8000-000000000001',
  reporter_name: 'Ana',
  reported: 'bbbbbbbb-0000-4000-8000-000000000002',
  reason: 'card',
  reported_at: '2026-12-04T05:15:34.123456+00:00',
  snapshot: { name: 'Ben', boards: [{ year: 2027, title: 'My year', goals: ['Rude goal', 'Nap'] }] },
  ...extra,
});

const networkWith = (reports: Report[], answers: Record<string, () => Response> = {}) =>
  fakeNetwork({
    '/rest/v1/rpc/reports_to_email': () => Response.json(reports),
    '/rest/v1/rpc/mark_report_emailed': () => new Response(null, { status: 204 }),
    ...answers,
  });
const bodyOf = (call: { init?: RequestInit }) => JSON.parse(call.init?.body as string);

let logged: jest.SpyInstance;
let noted: jest.SpyInstance;
beforeEach(() => {
  logged = jest.spyOn(console, 'error').mockImplementation(() => {});
  noted = jest.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  logged.mockRestore();
  noted.mockRestore();
});

describe('report-email', () => {
  it('asks the database as the server, emails each waiting report, and marks it sent', async () => {
    const second = report({ reporter_name: 'Cat', reason: 'name' });
    const network = networkWith([report(), second]);
    const mail = postbox();
    const response = await handle(request(), env(settings), network.fetcher, mail.send);

    expect(response.status).toBe(200);
    expect(network.calls.map((call) => call.url.replace(SUPABASE, ''))).toEqual([
      '/auth/v1/user',
      '/rest/v1/rpc/reports_to_email',
      '/rest/v1/rpc/mark_report_emailed',
      '/rest/v1/rpc/mark_report_emailed',
    ]);
    expect(network.sent('/rest/v1/rpc/reports_to_email')[0].init?.headers).toMatchObject({
      authorization: `Bearer ${SERVER_KEY}`,
    });
    expect(mail.sent.map((one) => one.email.subject)).toEqual([
      'Funkfinger Bingo: Ben was reported',
      'Funkfinger Bingo: Ben was reported',
    ]);
    expect(mail.sent[0].config).toEqual({
      hostname: 'smtp.mail.example',
      port: 465,
      username: 'mailer',
      password: SECRET,
      from: 'reports@funkfinger.example',
      to: 'me@funkfinger.example',
    });
    expect(bodyOf(network.sent('/rest/v1/rpc/mark_report_emailed')[0])).toEqual({
      reporter: report().reporter,
      reported: report().reported,
      reported_at: report().reported_at,
    });
    expect(noted).toHaveBeenCalledWith('Reports emailed: 2');
  });

  it('tells the app nothing about any report, and logs none of it', async () => {
    const network = networkWith([report()]);
    const response = await handle(request(), env(settings), network.fetcher, postbox().send);
    const answered = await response.text();
    const logs = JSON.stringify([...noted.mock.calls, ...logged.mock.calls]);
    for (const secret of ['Ben', 'Ana', 'Rude goal', report().reporter, report().reported, SECRET, SERVER_KEY]) {
      expect(answered).not.toContain(secret);
      expect(logs).not.toContain(secret);
    }
    expect(JSON.parse(answered)).toEqual({ ok: true });
  });

  it('sends nothing the caller chose: what the app posts is ignored', async () => {
    const network = networkWith([]);
    const mail = postbox();
    await handle(
      request({ to: 'someone@else.example', text: 'spam' }),
      env(settings),
      network.fetcher,
      mail.send,
    );
    expect(mail.sent).toHaveLength(0);
    expect(bodyOf(network.sent('/rest/v1/rpc/reports_to_email')[0])).toEqual({});
    expect(noted).toHaveBeenCalledWith('Reports emailed: 0');
  });

  it('leaves a report unsent when the mail service refuses it, and says how far it got', async () => {
    const network = networkWith([report(), report({ reason: 'name' })]);
    const response = await handle(request(), env(settings), network.fetcher, postbox(2).send);
    expect(response.status).toBe(200);
    expect(network.sent('/rest/v1/rpc/mark_report_emailed')).toHaveLength(1);
    expect(logged).toHaveBeenCalledWith('Reports emailed: 1 of 2:', 'The mail service refused');
  });

  it('stops when a sent report cannot be marked, so it is not emailed over and over in one call', async () => {
    const network = networkWith([report(), report({ reason: 'name' })], {
      '/rest/v1/rpc/mark_report_emailed': () => new Response('no', { status: 500 }),
    });
    const mail = postbox();
    await handle(request(), env(settings), network.fetcher, mail.send);
    expect(mail.sent).toHaveLength(1);
    expect(logged).toHaveBeenCalledWith(
      'Reports emailed: 0 of 2:',
      'Could not mark a report as sent (500)',
    );
  });

  it('says so when the database cannot be asked', async () => {
    const network = networkWith([], {
      '/rest/v1/rpc/reports_to_email': () => new Response('no', { status: 500 }),
    });
    const mail = postbox();
    const response = await handle(request(), env(settings), network.fetcher, mail.send);
    expect(response.status).toBe(200);
    expect(mail.sent).toHaveLength(0);
    expect(logged).toHaveBeenCalledWith('Reports emailed: 0 of 0:', 'Could not ask the database (500)');
  });

  it.each(['SUPABASE_SERVICE_ROLE_KEY', 'SMTP_PASSWORD', 'REPORT_EMAIL_TO'])(
    'does nothing without %s',
    async (missing) => {
      const network = networkWith([report()]);
      const mail = postbox();
      const response = await handle(
        request(),
        env({ ...settings, [missing]: undefined }),
        network.fetcher,
        mail.send,
      );
      expect(mail.sent).toHaveLength(0);
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ error: 'not_configured' });
      expect(network.calls).toHaveLength(1);
    },
  );

  it('does nothing for someone who is not signed in', async () => {
    const network = networkWith([report()], {
      '/auth/v1/user': () => new Response('{}', { status: 401 }),
    });
    const response = await handle(request(), env(settings), network.fetcher, postbox().send);
    expect(response.status).toBe(401);
    expect(network.calls).toHaveLength(1);
  });
});

describe('emailFor', () => {
  it('says who, whom, why, what was there, and what to do', () => {
    const { subject, text } = emailFor(report());
    expect(subject).toBe('Funkfinger Bingo: Ben was reported');
    for (const line of [
      'Why: Something on their card',
      'When: 2026-12-04T05:15:34.123456+00:00',
      'Reported: Ben',
      `  account ${report().reported}`,
      'Reported by: Ana',
      `  account ${report().reporter}`,
      'Card 2027: My year',
      '  - Rude goal',
      '  - Nap',
      'What to do:',
    ]) {
      expect(text).toContain(line);
    }
  });

  it('lists the goals that had a photo, where each file is, and how to look', () => {
    const file = `${report().reported}/cccccccc-0000-4000-8000-000000000003/4.jpg`;
    const { text } = emailFor(
      report({
        reason: 'photo',
        snapshot: {
          name: 'Ben',
          boards: [
            {
              year: 2027,
              title: 'My year',
              goals: ['Nap'],
              photos: [
                { square: 4, goal: 'Nap', caption: 'zzz', file },
                { square: 9, goal: '', caption: ' ' },
                {},
              ],
            },
          ],
        },
      }),
    );
    expect(text).toContain('Why: A photo');
    expect(text).toContain(`  - square 4, Nap: ${file}\n    caption: zzz`);
    expect(text).toContain('  - square 9, (no goal): (no file)\n');
    expect(text.match(/caption:/g)).toHaveLength(1);
    expect(text).toContain('  - square ?, (no goal): (no file)');
    expect(text).toContain('To see a photo: Supabase dashboard, Storage');
  });

  it('says nothing about photos when no card had one', () => {
    const { text } = emailFor(report());
    expect(text).not.toContain('Photos');
    expect(text).not.toContain('To see a photo');
  });

  it('copes with a person with no name, no cards, and a reason it does not know', () => {
    const { subject, text } = emailFor(
      report({ reporter_name: ' ', reason: 'new-reason', snapshot: { name: '', boards: [] } }),
    );
    expect(subject).toBe('Funkfinger Bingo: (no name) was reported');
    expect(text).toContain('Why: new-reason');
    expect(text).toContain('Reported by: (no name)');
    expect(text).toContain('(no cards)');
  });

  it('copes with a snapshot that is missing or oddly shaped', () => {
    expect(emailFor(report({ snapshot: null })).text).toContain('(no cards)');
    const { text } = emailFor(
      report({ snapshot: { name: 'Ben', boards: [{ year: 2027, title: '', goals: [] }, {}] } }),
    );
    expect(text).toContain('Card 2027: (no title)');
    expect(text).toContain('  (no goals)');
    expect(text).toContain('Card ?: (no title)');
  });
});

describe('a very long card', () => {
  const full = (year: number) => ({
    year,
    title: `Card ${year}`,
    goals: Array.from({ length: 25 }, (_, n) => `goal ${year}-${n}`),
    photos: Array.from({ length: 25 }, (_, n) => ({ square: n, goal: 'g', file: `file ${year}-${n}` })),
  });
  const textOf = (years: number[]) =>
    emailFor(report({ snapshot: { name: 'Ben', boards: years.map(full) } })).text;

  it('lists four full cards in full', () => {
    const text = textOf([2024, 2025, 2026, 2027]);
    expect(text).toContain('goal 2027-24');
    expect(text).toContain('file 2027-24');
    expect(text).not.toContain('Not listed');
  });

  it('stops there, and says how much it left out', () => {
    const text = textOf([2024, 2025, 2026, 2027, 2028, 2029]);
    expect(text).not.toContain('2028');
    expect(text).toContain('Not listed: 100 more goals and photos. They are in private.reports.');
  });
});
