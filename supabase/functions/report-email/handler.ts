/**
 * Emails the person who runs the app when a friend is reported.
 *
 * The app calls this straight after `report_friend` has kept a report. It
 * sends nothing the caller chooses: it asks the database (as the server) for
 * every report not yet emailed, sends one email for each over SMTP,
 * and marks each as sent. So a report whose email failed goes with the next
 * call (ten minutes later at the soonest), and calling again sends nothing
 * twice. The database also holds back more than one email a day about the same
 * pair, and more than five a day from one reporter (`reports_to_email`).
 *
 * A report holds two people's ids and a copy of one person's name and goals,
 * with which goals had a photo, its caption, and where each file is kept (not the photos).
 * None of it goes back to the app or into the logs; it goes only into the
 * email. This and `notify` are the functions that use the server's own role.
 *
 * Best effort: the report is already kept. If this fails, it stays unsent
 * and is still in `private.reports`.
 *
 * `index.ts` plugs this into the Edge runtime and hands it the mail library
 * (`send`), which is the one part the tests replace with a fake.
 */
import { type Env, type Fetch, json, reason, rpc, signedInCaller } from '../_shared/apple.ts';
import { type Email, type SendMail, readMailConfig } from '../_shared/mail.ts';

type Board = { year?: unknown; title?: unknown; goals?: unknown; photos?: unknown };
type Photo = { square?: unknown; goal?: unknown; caption?: unknown; file?: unknown };

/** One report as `reports_to_email` answers it. */
export type Report = {
  reporter: string;
  reporter_name: string;
  reported: string;
  reason: string;
  reported_at: string;
  snapshot: { name?: unknown; boards?: unknown } | null;
};

const REASONS: Record<string, string> = {
  card: 'Something on their card',
  photo: 'A photo',
  name: 'Their name',
  other: 'Something else',
};

/**
 * The most goals and photos one email lists: four full cards. Everything is
 * in `private.reports`, and the email says how many it left out.
 */
export const MOST_LISTED = 200;

const said = (value: unknown, otherwise: string) =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : otherwise;

/** The email for one report: who, whom, why, what was there, and what to do. */
export function emailFor(report: Report): Email {
  const reportedName = said(report.snapshot?.name, '(no name)');
  const boards = Array.isArray(report.snapshot?.boards) ? (report.snapshot.boards as Board[]) : [];
  let hasPhotos = false;
  let room = MOST_LISTED;
  let leftOut = 0;
  /** As much of a list as there is still room for. */
  const fitting = <Item>(all: Item[]): Item[] => {
    const some = all.slice(0, room);
    room -= some.length;
    leftOut += all.length - some.length;
    return some;
  };
  const cards = boards.flatMap((board) => {
    const everyGoal = Array.isArray(board?.goals) ? board.goals : [];
    const everyPhoto = Array.isArray(board?.photos) ? (board.photos as Photo[]) : [];
    // Nothing of this card fits: it is counted below, not headed.
    if (room === 0 && everyGoal.length + everyPhoto.length > 0) {
      leftOut += everyGoal.length + everyPhoto.length;
      return [];
    }
    const goals = fitting(everyGoal);
    const photos = fitting(everyPhoto);
    if (photos.length > 0) hasPhotos = true;
    return [
      `Card ${said(String(board?.year ?? ''), '?')}: ${said(board?.title, '(no title)')}`,
      ...(goals.length === 0
        ? ['  (no goals)']
        : goals.map((goal) => `  - ${said(goal, '(blank)')}`)),
      ...(photos.length === 0
        ? []
        : [
            '  Photos (squares count from 0):',
            ...photos.map(
              (photo) =>
                `  - square ${said(String(photo?.square ?? ''), '?')}, ${said(photo?.goal, '(no goal)')}: ${said(photo?.file, '(no file)')}` +
                // The caption is the person's own words, shown under the photo.
                (said(photo?.caption, '') === ''
                  ? ''
                  : `\n    caption: ${said(photo?.caption, '')}`),
            ),
          ]),
      '',
    ];
  });
  return {
    subject: `Funkfinger Bingo: ${reportedName} was reported`,
    text: [
      'A friend was reported in Funkfinger Bingo. Apple expects a look within a day.',
      '',
      `Why: ${REASONS[report.reason] ?? report.reason}`,
      `When: ${report.reported_at}`,
      '',
      `Reported: ${reportedName}`,
      `  account ${report.reported}`,
      `Reported by: ${said(report.reporter_name, '(no name)')}`,
      `  account ${report.reporter}`,
      '',
      'Their name and cards as they were when reported:',
      '',
      ...(cards.length === 0 ? ['(no cards)', ''] : cards),
      ...(leftOut > 0
        ? [`Not listed: ${leftOut} more goals and photos. They are in private.reports.`, '']
        : []),
      ...(hasPhotos
        ? [
            'To see a photo: Supabase dashboard, Storage, the "photos" bucket, then the',
            'file named above. It is the photo as it is now; it may have been replaced or',
            'taken off since. To remove one, delete the file there.',
            '',
          ]
        : []),
      'What to do: read the above. If it should not be there, delete that account',
      '(auth.users, by its id) in the Supabase dashboard, and first the folder',
      'named with that id in the "photos" bucket, which does not go with the',
      'account. When it is dealt with,',
      'delete the report from private.reports: the privacy policy says a report',
      'is kept only until then.',
      '',
      'If the same person reports them again within a day, that newer report is',
      'kept in private.reports and is not emailed until a day has passed.',
    ].join('\n'),
  };
}

export async function handle(
  request: Request,
  env: Env,
  fetcher: Fetch,
  send: SendMail,
): Promise<Response> {
  const caller = await signedInCaller(request, env, fetcher);
  if (caller instanceof Response) return caller;

  // The server's own key: the Edge runtime sets it. It never leaves here.
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  const mail = readMailConfig(env);
  if (!key || !mail) {
    console.error('No report emailed: the server key or the mail settings are not set');
    return json(500, { error: 'not_configured' });
  }
  const server = { url: caller.url, headers: { authorization: `Bearer ${key}`, apikey: key } };

  // Every call leaves one line in the logs saying what happened, and no more.
  let sent = 0;
  let waiting = 0;
  try {
    const asked = await rpc(server, 'reports_to_email', {}, fetcher);
    if (!asked.ok) throw new Error(`Could not ask the database (${asked.status})`);
    const reports = ((await asked.json()) ?? []) as Report[];
    waiting = reports.length;
    for (const report of reports) {
      await send(mail, emailFor(report));
      const marked = await rpc(
        server,
        'mark_report_emailed',
        { reporter: report.reporter, reported: report.reported, reported_at: report.reported_at },
        fetcher,
      );
      if (!marked.ok) throw new Error(`Could not mark a report as sent (${marked.status})`);
      sent += 1;
    }
    console.log(`Reports emailed: ${sent}`);
  } catch (error) {
    console.error(`Reports emailed: ${sent} of ${waiting}:`, reason(error));
  }
  // The app learns nothing about any report, only that it asked.
  return json(200, { ok: true });
}
