// Run with: npm test   (builds the site into _site/, then checks it)
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

const SITE = new URL('_site/', import.meta.url).pathname;
const page = (path) => readFileSync(join(SITE, path), 'utf8');

/** Every HTML file the build wrote. */
const pages = readdirSync(SITE, { recursive: true })
  .map(String)
  .filter((name) => name.endsWith('.html'));

describe('the addresses other things point at', () => {
  // The App Store listing, the app's Connect screen and the share page link
  // to these. They must never move.
  for (const path of [
    'index.html',
    'apps/index.html',
    'bingo/index.html',
    'bingo/support/index.html',
    'bingo/privacy/index.html',
    'bingo/terms/index.html',
    'bingo/icon.png',
    'site.css',
  ]) {
    it(`has /${path}`, () => assert.ok(existsSync(join(SITE, path))));
  }

  it('has those six pages and no others', () => assert.equal(pages.length, 6));

  it('links the front page to the apps page, and the apps page to Bingo', () => {
    assert.ok(page('index.html').includes('href="/apps/"'));
    assert.ok(page('apps/index.html').includes('href="/bingo/"'));
  });
});

describe('the donation link (docs/features/donate.md)', () => {
  const donate = 'https://www.paypal.com/donate/?cmd=_s-xclick&amp;hosted_button_id=9NL4XNBLDBLLY';
  for (const path of ['bingo/index.html', 'bingo/support/index.html']) {
    it(`is on /${path}, to Peer Solutions' own PayPal button`, () => {
      assert.ok(page(path).includes(`href="${donate}"`));
      assert.ok(page(path).includes('Peer Solutions'));
    });
  }
});

describe('every page', () => {
  it('loads nothing from another site, and runs no script', () => {
    for (const name of pages) {
      const html = page(name);
      assert.equal(/<script\b/i.test(html), false, `${name} has a script`);
      assert.equal(
        /<(?:link|img|iframe|source|video|audio)\b[^>]*(?:src|href)="(?:https?:)?\/\//i.test(html),
        false,
        `${name} loads from elsewhere`,
      );
      assert.equal(/\son[a-z]+=/i.test(html), false, `${name} has an inline handler`);
    }
    const css = page('site.css');
    assert.equal(/@import|url\(/i.test(css), false, 'site.css loads something');
  });

  it('has a title and a description, and no template left unfilled', () => {
    for (const name of pages) {
      const html = page(name);
      assert.match(html, /<title>[^<]+<\/title>/, name);
      assert.match(html, /<meta\s+name="description"\s+content="[^"]+"/, name);
      assert.equal(/\{\{|\{%|undefined/.test(html), false, `${name} has an unfilled blank`);
    }
  });
});

describe('the privacy policy and the terms', () => {
  for (const name of ['privacy', 'terms']) {
    const html = page(`bingo/${name}/index.html`);

    it(`${name}: says when it was last updated`, () => {
      assert.match(html, /<p class="updated">Last updated: [A-Z][a-z]+ \d{1,2}, \d{4}<\/p>/);
    });
  }

  it('privacy: the newest line under Changes carries the "Last updated" date', () => {
    const html = page('bingo/privacy/index.html');
    const updated = html.match(/Last updated: ([^<]+)</)[1];
    const changes = html.slice(html.indexOf('>Changes</h2>'));
    const newest = changes.match(/<li><strong>([^<]+):<\/strong>/)[1];
    assert.equal(newest, updated);
  });
});
