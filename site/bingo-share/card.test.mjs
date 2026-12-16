// Run with: node --test   (in this folder; nothing to install)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import {
  APP_STORE,
  codeGroups,
  inviteCodeFrom,
  inviteHtml,
  isInvitePath,
  cardFrom,
  cardHtml,
  escapeHtml,
  finishedLines,
  photoPositions,
  picturedSquareHtml,
  progressLine,
  reportHref,
  shareIdFrom,
  textStep,
} from './card.js';
import { SUPABASE_KEY, SUPABASE_URL } from './config.js';

const ID = 'Ab3_dE-6hI9kLmN2pQr5tU';

/** An answer as `shared_board` gives it. */
const answer = (squares = [], title = 'Big Year') => ({ title, year: 2027, squares });
const goal = (position, title, done = false) => ({ position, title, done, is_free: false });
const free = (position) => ({ position, title: '', done: false, is_free: true });

describe('the share id in the address', () => {
  it('is the one thing in the path', () => {
    assert.equal(shareIdFrom(`/${ID}`), ID);
    assert.equal(shareIdFrom(`/${ID}/`), ID);
  });

  it('is nothing for the front page', () => {
    assert.equal(shareIdFrom('/'), null);
    assert.equal(shareIdFrom(''), null);
  });

  it('is nothing for anything not shaped like an id', () => {
    for (const path of [
      '/short',
      `/${ID}x`,
      `/${ID.slice(1)}`,
      `/a/${ID}`,
      `/${ID}/more`,
      '/index.html',
      `/${ID.slice(0, 21)}%`,
      `/${ID.slice(0, 21)}.`,
    ]) {
      assert.equal(shareIdFrom(path), null, path);
    }
  });
});

describe('the answer as a card', () => {
  it('has 25 squares, empty where the answer says nothing', () => {
    const card = cardFrom(answer([goal(0, 'Fly a kite'), goal(24, 'Swim', true), free(12)]));
    assert.equal(card.squares.length, 25);
    assert.deepEqual(card.squares[0], { title: 'Fly a kite', done: false, free: false });
    assert.deepEqual(card.squares[24], { title: 'Swim', done: true, free: false });
    assert.deepEqual(card.squares[12], { title: '', done: false, free: true });
    assert.deepEqual(card.squares[1], { title: '', done: false, free: false });
  });

  it('keeps the title, and calls an unnamed card "Goals" and its year', () => {
    assert.equal(cardFrom(answer([], 'Big Year')).title, 'Big Year');
    assert.equal(cardFrom(answer([], '')).title, 'Goals 2027');
    assert.equal(cardFrom(answer([], '   ')).title, 'Goals 2027');
    assert.equal(cardFrom({ squares: [] }).title, 'Goals');
  });

  it('is no card when the id matched nothing', () => {
    assert.equal(cardFrom(null), null);
  });

  it('is no card for an answer it does not understand', () => {
    for (const odd of [undefined, 'nope', 7, [], {}, { squares: 'x' }, { message: 'error' }]) {
      assert.equal(cardFrom(odd), null);
    }
  });

  it('skips squares that make no sense, and keeps the rest', () => {
    const card = cardFrom(
      answer([
        null,
        'x',
        goal(-1, 'Before the card'),
        goal(25, 'After the card'),
        goal(1.5, 'Between squares'),
        goal('2', 'Not a number'),
        goal(3, 'Fine'),
      ]),
    );
    assert.deepEqual(
      card.squares.filter((square) => square.title !== '').map((square) => square.title),
      ['Fine'],
    );
  });

  it('never has an empty or free square done', () => {
    const card = cardFrom(
      answer([
        { position: 0, title: '', done: true, is_free: false },
        { position: 1, title: '', done: true, is_free: true },
        { position: 2, title: 'A goal', done: 'yes', is_free: false },
      ]),
    );
    assert.equal(card.squares.some((square) => square.done), false);
  });

  it('drops anything else the answer carries', () => {
    const card = cardFrom({ ...answer([goal(0, 'Fly a kite')]), owner: 'Ana', id: 'x' });
    assert.deepEqual(Object.keys(card).sort(), ['squares', 'title']);
    assert.deepEqual(Object.keys(card.squares[0]).sort(), ['done', 'free', 'title']);
  });
});

describe('finished lines', () => {
  const row = (r, done = true) => [0, 1, 2, 3, 4].map((c) => goal(r * 5 + c, `Goal ${r}${c}`, done));

  it('finds none on a new card', () => {
    assert.deepEqual(finishedLines(cardFrom(answer([free(12)]))), []);
  });

  it('finds a row, a column and both diagonals', () => {
    assert.deepEqual(finishedLines(cardFrom(answer(row(1)))), [[5, 6, 7, 8, 9]]);
    const column = [0, 1, 2, 3, 4].map((r) => goal(r * 5 + 2, `Goal ${r}`, true));
    assert.deepEqual(finishedLines(cardFrom(answer(column))), [[2, 7, 12, 17, 22]]);
    const down = [0, 6, 12, 18, 24].map((p) => goal(p, `Goal ${p}`, true));
    assert.deepEqual(finishedLines(cardFrom(answer(down))), [[0, 6, 12, 18, 24]]);
    const up = [4, 8, 12, 16, 20].map((p) => goal(p, `Goal ${p}`, true));
    assert.deepEqual(finishedLines(cardFrom(answer(up))), [[4, 8, 12, 16, 20]]);
  });

  it('lets a free square fill its place', () => {
    const squares = [goal(10, 'a', true), goal(11, 'b', true), free(12), goal(13, 'c', true), goal(14, 'd', true)];
    assert.deepEqual(finishedLines(cardFrom(answer(squares))), [[10, 11, 12, 13, 14]]);
  });

  it('does not count a line with a goal still to do, or of free squares only', () => {
    assert.deepEqual(finishedLines(cardFrom(answer([...row(0).slice(0, 4), goal(4, 'Not yet')]))), []);
    assert.deepEqual(finishedLines(cardFrom(answer([0, 1, 2, 3, 4].map(free)))), []);
  });
});

describe('the count', () => {
  it('counts goals done out of squares that are not free', () => {
    assert.equal(progressLine(cardFrom(answer([free(12), goal(0, 'a', true), goal(1, 'b')]))), '1 of 24 done');
  });

  it('adds the bingos when there are any', () => {
    const rows = (count) =>
      Array.from({ length: count * 5 }, (_, position) => goal(position, `Goal ${position}`, true));
    assert.equal(progressLine(cardFrom(answer(rows(1)))), '5 of 25 done • 1 bingo');
    assert.equal(progressLine(cardFrom(answer(rows(2)))), '10 of 25 done • 2 bingos');
  });
});

describe('goal type', () => {
  it('gets smaller as the goal gets longer', () => {
    assert.equal(textStep('Fly a kite'), 1);
    assert.equal(textStep('Learn to juggle three'), 2);
    assert.equal(textStep('Walk the whole river path in one go'), 3);
    assert.equal(textStep('x'.repeat(5) + ' ' + 'word '.repeat(10)), 4);
  });

  it('drops a size for a long word, so words are not broken', () => {
    assert.equal(textStep('Snorkelling'), 3);
    assert.equal(textStep('Supercalifragilistic'), 4);
  });
});

describe('the card as HTML', () => {
  it('makes what people wrote safe', () => {
    assert.equal(escapeHtml(`<b onclick="x">&'`), '&lt;b onclick=&quot;x&quot;&gt;&amp;&#39;');
    const html = cardHtml(
      cardFrom(answer([goal(0, '<img src=x onerror=alert(1)>', true)], '<script>alert(1)</script>')),
    );
    assert.equal(html.includes('<img'), false);
    assert.equal(html.includes('<script'), false);
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  });

  it('uses no inline styles or scripts, so the page can forbid them', () => {
    const html = cardHtml(cardFrom(answer([goal(0, 'Fly a kite', true), free(12)])));
    assert.equal(/\sstyle=/.test(html), false);
    assert.equal(/\son[a-z]+=/.test(html), false);
  });

  it('has the banner, the title, the count and 25 squares', () => {
    const html = cardHtml(cardFrom(answer([goal(0, 'Fly a kite'), free(12)])));
    assert.ok(html.includes('aria-label="Bingo"'));
    assert.ok(html.includes('<h1 class="title">Big Year</h1>'));
    assert.ok(html.includes('0 of 24 done'));
    assert.equal(html.match(/<li class="square/g).length, 25);
  });

  it('daubs a done goal and leaves the others', () => {
    const html = cardHtml(cardFrom(answer([goal(0, 'Fly a kite', true), goal(1, 'Swim')])));
    assert.equal(html.match(/class="blot /g).length, 1);
    assert.ok(html.includes('Fly a kite<span class="sr">, done</span>'));
  });

  it('marks the squares of a finished line, and only those', () => {
    const squares = [0, 1, 2, 3, 4].map((p) => goal(p, `Goal ${p}`, true));
    const html = cardHtml(cardFrom(answer([...squares, goal(5, 'Other', true)])));
    assert.equal(html.match(/<li class="square done line"/g).length, 5);
    assert.equal(html.match(/<li class="square done"/g).length, 1);
  });

  it('shows a free square with its star', () => {
    const html = cardHtml(cardFrom(answer([free(12)])));
    assert.ok(html.includes('<li class="square free"><span class="free-label">Free</span><svg'));
  });
});

describe('the squares with a photo', () => {
  const squares = [goal(0, 'Fly a kite', true), goal(1, 'Swim'), goal(7, 'Bake', true), free(12)];
  const withPhotos = (photos) => ({ ...answer(squares), photos });
  const positions = (photos) => photoPositions(withPhotos(photos), cardFrom(withPhotos(photos)));

  it('are the done goals the server lists, lowest first', () => {
    assert.deepEqual(positions([7, 0]), [0, 7]);
  });

  it('are none when the owner has photos off', () => {
    assert.deepEqual(positions([]), []);
  });

  it('are none for a server from before photos, or a list that makes no sense', () => {
    assert.deepEqual(photoPositions(answer(squares), cardFrom(answer(squares))), []);
    for (const odd of [null, 'all', 7, true, { 0: 0 }]) assert.deepEqual(positions(odd), [], `${odd}`);
  });

  it('leave out anything that is not a done goal on the card', () => {
    // A goal not done, a free square, an empty square, off the card, not a place.
    assert.deepEqual(positions([1, 12, 3, 25, -1, 0.5, '0', null, [7], 7]), [7]);
  });

  it('name each square once', () => {
    assert.deepEqual(positions([0, 0, 7, 0]), [0, 7]);
  });
});

describe('a square with its photo', () => {
  const square = { title: 'Fly a kite', done: true, free: false };
  const src = 'blob:https://bingo.funkfinger.com/3f0c';

  it('is the picture and the goal on a band, with no blot', () => {
    assert.equal(
      picturedSquareHtml(square, false, src),
      `<li class="square done pictured"><img class="photo" src="${src}" alt="" />` +
        '<span class="caption">Fly a kite<span class="sr">, done</span></span></li>',
    );
    assert.equal(picturedSquareHtml(square, false, src).includes('blot'), false);
  });

  it('is marked when it is in a finished line', () => {
    assert.ok(picturedSquareHtml(square, true, src).startsWith('<li class="square done pictured line">'));
  });

  it('makes the goal and the address safe', () => {
    const html = picturedSquareHtml(
      { title: '<img src=x onerror=alert(1)> & "more"', done: true, free: false },
      false,
      'blob:x" onload="alert(1)',
    );
    assert.equal(html.match(/<img/g).length, 1);
    assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt; &amp; &quot;more&quot;'));
    assert.ok(html.includes('src="blob:x&quot; onload=&quot;alert(1)"'));
  });

  it('opens nothing and uses no inline styles or scripts', () => {
    const html = picturedSquareHtml(square, true, src);
    assert.equal(/<a\b|<button\b|href=/.test(html), false);
    assert.equal(/\sstyle=/.test(html), false);
    assert.equal(/\son[a-z]+=/.test(html), false);
  });
});

describe('an invite link', () => {
  it('is /invite, with or without a code in the path', () => {
    for (const path of ['/invite', '/invite/', '/invite/AB12CD34EF', '/invite/AB12CD34EF/']) {
      assert.equal(isInvitePath(path), true, path);
    }
  });

  it('is nothing else, and never a share link', () => {
    for (const path of ['/', '', `/${ID}`, '/invited', '/Invite', '/x/invite', '/invite/a/b']) {
      assert.equal(isInvitePath(path), false, path);
    }
    assert.equal(shareIdFrom('/invite'), null);
    assert.equal(shareIdFrom('/invite/AB12CD34EF'), null);
  });

  it('carries its code after the #, or in the path', () => {
    assert.equal(inviteCodeFrom('/invite', '#AB12CD34EF'), 'AB12CD34EF');
    assert.equal(inviteCodeFrom('/invite/', '#AB12CD34EF'), 'AB12CD34EF');
    assert.equal(inviteCodeFrom('/invite/AB12CD34EF', ''), 'AB12CD34EF');
    assert.equal(inviteCodeFrom('/invite/PATHCODE00', '#HASHCODE00'), 'HASHCODE00');
  });

  it('keeps letters and digits only, in capitals', () => {
    assert.equal(inviteCodeFrom('/invite', '#ab12c-d34ef'), 'AB12CD34EF');
    assert.equal(inviteCodeFrom('/invite', '# ab12c d34ef '), 'AB12CD34EF');
    assert.equal(inviteCodeFrom('/invite', '#<b>x</b>'), 'BXB');
    assert.equal(inviteCodeFrom('/invite', '#café'), 'CAF');
    assert.equal(inviteCodeFrom('/invite', '#AB12C%20D34EF'), 'AB12CD34EF');
    assert.equal(inviteCodeFrom('/invite/AB12C%2DD34EF', ''), 'AB12CD34EF');
    assert.equal(inviteCodeFrom('/invite', '#AB%ZZ'), 'ABZZ');
  });

  it('has no code when there is none, or it is too long to be one', () => {
    assert.equal(inviteCodeFrom('/invite', ''), null);
    assert.equal(inviteCodeFrom('/invite', '#'), null);
    assert.equal(inviteCodeFrom('/invite', '#-- --'), null);
    assert.equal(inviteCodeFrom('/invite', `#${'A'.repeat(21)}`), null);
    assert.equal(inviteCodeFrom('/invite', `#${'A'.repeat(20)}`), 'A'.repeat(20));
    assert.equal(inviteCodeFrom(`/invite/${'A'.repeat(21)}`, ''), null);
    assert.equal(inviteCodeFrom(`/${ID}`, '#AB12CD34EF'), null);
  });

  it('shows its code in groups of five', () => {
    assert.deepEqual(codeGroups('AB12CD34EF'), ['AB12C', 'D34EF']);
    assert.deepEqual(codeGroups('AB12CD3'), ['AB12C', 'D3']);
  });
});

describe('the invite page', () => {
  it('says what it is, shows the code, the steps and the App Store', () => {
    const html = inviteHtml('AB12CD34EF');
    assert.ok(html.includes('<h1>You&rsquo;re invited to Funkfinger Bingo!</h1>'));
    assert.ok(html.includes('<p class="code"><span>AB12C</span> <span>D34EF</span></p>'));
    assert.equal(html.match(/<li>/g).length, 4);
    assert.ok(html.includes(`href="${APP_STORE}"`));
    assert.equal(APP_STORE, 'https://apps.apple.com/app/id6841231389');
  });

  it('is the same page without the code and its step when there is no code', () => {
    const html = inviteHtml(null);
    assert.ok(html.includes('<h1>You&rsquo;re invited to Funkfinger Bingo!</h1>'));
    assert.equal(html.includes('class="code'), false);
    assert.equal(html.match(/<li>/g).length, 3);
    assert.ok(html.includes(`href="${APP_STORE}"`));
  });

  it('makes whatever was in the address safe', () => {
    const html = inviteHtml(inviteCodeFrom('/invite', '#<img src=x onerror=alert(1)>'));
    assert.equal(html.includes('<img'), false);
    // Even a code that reached the page some other way is escaped.
    assert.ok(inviteHtml('<b>&').includes('<span>&lt;b&gt;&amp;</span>'));
  });

  it('uses no inline styles or scripts, and links only to the App Store', () => {
    const html = inviteHtml('AB12CD34EF');
    assert.equal(/\sstyle=/.test(html), false);
    assert.equal(/\son[a-z]+=/.test(html), false);
    assert.deepEqual(html.match(/href="[^"]*"/g), [`href="${APP_STORE}"`]);
  });
});

describe('the report link', () => {
  it('writes to us with the card named', () => {
    const href = reportHref(ID);
    assert.ok(href.startsWith('mailto:info@funkfinger.com?'));
    assert.ok(decodeURIComponent(href).includes(`Card: ${ID}`));
  });
});

describe('the page', () => {
  const here = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
  const html = here('index.html');

  it('may talk to the server in config.js and nowhere else', () => {
    const policy = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)[1];
    assert.ok(policy.includes(`connect-src ${SUPABASE_URL};`));
    assert.ok(policy.includes("default-src 'none'"));
    assert.equal(policy.includes('unsafe'), false);
  });

  it('may show its own pictures and a photo held in memory, and no other', () => {
    const policy = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)[1];
    const sources = policy
      .split(';')
      .map((part) => part.trim().split(/\s+/))
      .find(([name]) => name === 'img-src');
    assert.deepEqual(sources, ['img-src', "'self'", 'blob:']);
  });

  it('asks for a photo the way it asks for the card: no cookies, no referrer', () => {
    const script = here('main.js');
    assert.ok(script.includes('/functions/v1/shared-photo'));
    assert.equal(script.match(/credentials: 'omit'/g).length, 2);
    assert.equal(script.match(/referrerPolicy: 'no-referrer'/g).length, 2);
    assert.equal(script.match(/cache: 'no-store'/g).length, 1);
  });

  it('carries a publishable key, never a secret one', () => {
    assert.match(SUPABASE_KEY, /^sb_publishable_/);
    assert.match(SUPABASE_URL, /^https:\/\/[a-z0-9]+\.supabase\.co$/);
  });

  it('loads nothing from another site', () => {
    for (const file of ['index.html', 'share.css']) {
      const outside = here(file).match(/(?:src|href)="https?:[^"]*"|url\(['"]?https?:/g);
      assert.equal(outside, null, `${file} loads ${outside}`);
    }
  });

  it('asks the server for nothing on an invite link', () => {
    const script = here('main.js');
    const invite = script.slice(script.indexOf('function showInvite'), script.indexOf('const shareId'));
    assert.ok(invite.includes('return showInvite();'));
    assert.equal(/fetch|askServer|SUPABASE/.test(invite), false);
  });

  it('tells iOS the app opens invite links, and only those, and names the App Clip', () => {
    const file = JSON.parse(here('.well-known/apple-app-site-association'));
    assert.deepEqual(file, {
      applinks: {
        details: [
          {
            appIDs: ['4C84FEF592.com.funkfinger.bingo'],
            components: [{ '/': '/invite' }, { '/': '/invite/*' }],
          },
        ],
      },
      // docs/features/app-clip.md: the clip may open from this site's links.
      appclips: { apps: ['4C84FEF592.com.funkfinger.bingo.clip'] },
    });
    assert.ok(here('deploy.sh').includes('.well-known'));
    // The host answers the address from this twin: it redirects a name with no extension.
    assert.equal(
      here('.well-known/apple-app-site-association.json'),
      here('.well-known/apple-app-site-association'),
    );
  });

  it('asks search engines to stay out and sends no referrer', () => {
    assert.ok(html.includes('<meta name="robots" content="noindex, nofollow" />'));
    assert.ok(html.includes('<meta name="referrer" content="no-referrer" />'));
  });
});
