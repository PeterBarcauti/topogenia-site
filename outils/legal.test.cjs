// legal.test.cjs
// Tests of the language of the two legal pages (assets/legal.js, decision 150): the choice is a pure function read here without a browser. The language asked for (?lang=, then the language kept, then the browser on a page that follows it), the language shown (the one asked for when the page has its block, else the fallback, never nothing), and what the two pages declare for it. Run from the site root: node --test "outils/*.test.cjs"

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { choose } = require('../assets/legal.js');

const site = path.resolve(__dirname, '..');
const read = (relative) => fs.readFileSync(path.join(site, relative), 'utf8');

/** What a page declares, read as assets/legal.js reads it. */
function declared(file) {
  const html = read(file);
  const root = /<html ([^>]*)>/.exec(html)[1];
  const one = (name) => { const m = new RegExp(`${name}="([^"]*)"`).exec(root); return m ? m[1] : undefined; };
  const buttons = [...html.matchAll(/<button type="button" data-lang="(\w+)" data-home="([^"]*)"/g)];
  return {
    html, page: one('lang'), fallback: one('data-lang-fallback'), byBrowser: one('data-lang-default') === 'browser',
    offered: buttons.map((m) => m[1]), homes: Object.fromEntries(buttons.map((m) => [m[1], m[2]])),
    blocks: [...html.matchAll(/<article lang="(\w+)" data-lang-block="\1"/g)].map((m) => m[1]),
    titles: Object.fromEntries(['en', 'ja'].map((lang) => [lang, one(`data-title-${lang}`)])),
  };
}
const PRIVACY = declared('confidentialite.html');
const NOTICE = declared('mentions-legales.html');
const pick = (page, { asked = null, kept = null, browser = [] } = {}) => choose({
  offered: page.offered, blocks: page.blocks, fallback: page.fallback, asked, kept, page: page.page, browser: page.byBrowser ? browser : null,
});

test('the_two_pages_declare_their_languages_their_homes_and_their_fallback', () => {
  for (const page of [PRIVACY, NOTICE]) {
    assert.deepEqual(page.offered, ['fr', 'en', 'ja']);
    assert.deepEqual(page.homes, { fr: './', en: 'en/', ja: 'ja/' });
    assert.equal(page.page, 'fr');
    assert.equal(page.fallback, 'en');
    assert.ok(page.titles.en, 'the English title is an attribute of the page');
    assert.ok(!/<link rel="alternate" hreflang/.test(page.html), 'one address, no alternate: ?lang= is a choice of reading');
    assert.match(page.html, /<link rel="canonical" href="https:\/\/topogenia\.com\/[a-z-]+\.html">/);
  }
  assert.deepEqual(PRIVACY.blocks, ['fr', 'en', 'ja']);
  assert.deepEqual(NOTICE.blocks, ['fr', 'en']);
  assert.ok(PRIVACY.byBrowser && !NOTICE.byBrowser, 'only the privacy policy follows the browser: the Store opens it');
  assert.ok(PRIVACY.titles.ja && PRIVACY.titles.ja.endsWith(' · Topogenia'));
  assert.match(NOTICE.html, /<p class="lang-notice" lang="ja" data-lang-notice="ja" hidden>[^<]+<\/p>/, 'the line that says the page is in English only, hidden until asked for');
  assert.ok(!/data-lang-notice/.test(PRIVACY.html), 'the privacy policy has every block: no such line');
});

test('lang_ja_shows_the_privacy_policy_in_japanese', () => {
  assert.deepEqual(pick(PRIVACY, { asked: 'ja' }), { wanted: 'ja', shown: 'ja' });
  assert.deepEqual(pick(PRIVACY, { asked: 'ja', kept: 'fr', browser: ['fr-FR'] }), { wanted: 'ja', shown: 'ja' }, '?lang= comes first');
});

test('the_browser_decides_on_the_privacy_policy_without_a_kept_language', () => {
  assert.deepEqual(pick(PRIVACY, { browser: ['ja-JP', 'en-US'] }), { wanted: 'ja', shown: 'ja' });
  assert.deepEqual(pick(PRIVACY, { browser: ['ja'] }), { wanted: 'ja', shown: 'ja' });
  assert.deepEqual(pick(PRIVACY, { browser: ['de-DE', 'de'] }), { wanted: 'en', shown: 'en' }, 'a language the page does not offer: the fallback');
  assert.deepEqual(pick(PRIVACY, { browser: ['fr-CA'] }), { wanted: 'fr', shown: 'fr' });
  assert.deepEqual(pick(PRIVACY, { browser: ['de-DE', 'ja-JP'] }), { wanted: 'ja', shown: 'ja' }, 'the first language of the browser that the page offers');
  assert.deepEqual(pick(PRIVACY, { browser: [] }), { wanted: 'en', shown: 'en' });
});

test('the_language_kept_comes_before_the_browser_and_an_unknown_one_is_ignored', () => {
  assert.deepEqual(pick(PRIVACY, { kept: 'ja', browser: ['fr-FR'] }), { wanted: 'ja', shown: 'ja' });
  assert.deepEqual(pick(PRIVACY, { kept: 'fr', browser: ['ja-JP'] }), { wanted: 'fr', shown: 'fr' });
  assert.deepEqual(pick(PRIVACY, { asked: 'xx', browser: ['ja-JP'] }), { wanted: 'ja', shown: 'ja' }, '?lang=xx is ignored');
  assert.deepEqual(pick(PRIVACY, { asked: 'xx', kept: 'zz', browser: ['fr'] }), { wanted: 'fr', shown: 'fr' });
  assert.deepEqual(pick(NOTICE, { asked: 'xx' }), { wanted: 'fr', shown: 'fr' });
});

test('lang_ja_on_the_legal_notice_shows_english_and_keeps_japanese_around_it', () => {
  assert.deepEqual(pick(NOTICE, { asked: 'ja' }), { wanted: 'ja', shown: 'en' }, 'the page has no Japanese block: English, the line saying so, the way back to ja/');
  assert.deepEqual(pick(NOTICE, { kept: 'ja' }), { wanted: 'ja', shown: 'en' });
  assert.equal(NOTICE.homes.ja, 'ja/');
  // The labels around the text exist in Japanese: the back link and the footer
  for (const label of ['<span data-lang-block="ja" hidden>', 'href="ja/about/"', 'href="ja/it-departments/"']) assert.ok(NOTICE.html.includes(label), label);
});

test('the_cases_of_french_and_english_are_those_of_before', () => {
  assert.deepEqual(pick(NOTICE), { wanted: 'fr', shown: 'fr' }, 'the legal notice does not follow the browser: French');
  assert.deepEqual(pick(NOTICE, { browser: ['en-US'] }), { wanted: 'fr', shown: 'fr' });
  assert.deepEqual(pick(NOTICE, { asked: 'en' }), { wanted: 'en', shown: 'en' });
  assert.deepEqual(pick(NOTICE, { kept: 'en' }), { wanted: 'en', shown: 'en' });
  assert.deepEqual(pick(PRIVACY, { asked: 'fr', kept: 'en' }), { wanted: 'fr', shown: 'fr' });
  assert.deepEqual(pick(PRIVACY, { kept: 'en', browser: ['fr-FR'] }), { wanted: 'en', shown: 'en' });
  assert.deepEqual(pick(PRIVACY, { browser: ['en-GB'] }), { wanted: 'en', shown: 'en' });
});

test('a_block_is_always_shown_whatever_is_asked', () => {
  for (const page of [PRIVACY, NOTICE]) {
    for (const asked of [null, 'fr', 'en', 'ja', 'xx', '']) {
      for (const kept of [null, 'fr', 'en', 'ja', 'zz']) {
        for (const browser of [[], ['ja-JP'], ['de'], ['fr'], ['zh-CN', 'ko']]) {
          const { wanted, shown } = pick(page, { asked, kept, browser });
          assert.ok(page.blocks.includes(shown), `${asked}, ${kept}, ${browser}: the page shows a block it has`);
          assert.ok(page.offered.includes(wanted), `${asked}, ${kept}, ${browser}: the language asked for is one of the buttons`);
        }
      }
    }
  }
});

test('the_script_names_no_language', () => {
  const script = read('assets/legal.js');
  assert.doesNotMatch(script.replace(/^\/\/.*$/gm, ''), /'(fr|en|ja)'|"(fr|en|ja)"/, 'the languages are read in the page');
  assert.ok(!script.includes('\r'));
});
