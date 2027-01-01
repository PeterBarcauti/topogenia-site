// langues.test.cjs
// Tests of the languages of the whole site (decision 150), on every page served: the alternates of the head (absolute addresses, the page itself among them, the same set on each twin, each target there, none on the legal pages), then the buttons of the languages (one per language served, to the twin of the page, else to the home of its section in that language, else to the home of the language), every local link, and no empty page. Run from the site root: node --test "outils/*.test.cjs"

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const site = path.resolve(__dirname, '..');
const ORIGIN = 'https://topogenia.com';
const SERVED = ['fr', 'en', 'ja'];
const HOME = { fr: '/', en: '/en/', ja: '/ja/' };
const LEGAL = ['confidentialite.html', 'mentions-legales.html'];
const read = (relative) => fs.readFileSync(path.join(site, ...relative.split('/')), 'utf8');

/** The pages of the site, as paths relative to its root (the paused blog left out). */
function pagesOfTheSite(dir = site, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return ['.git', 'node_modules', 'blog', 'outils', 'assets'].includes(entry.name) ? [] : pagesOfTheSite(path.join(dir, entry.name), `${prefix}${entry.name}/`);
    return entry.name.endsWith('.html') ? [`${prefix}${entry.name}`] : [];
  });
}
const PAGES = pagesOfTheSite();
const addressOf = (file) => `/${file.replace(/index\.html$/, '')}`;
/** The file a local address leads to, or null for an address outside the site. */
function fileOf(href, from) {
  const url = new URL(href, `${ORIGIN}${addressOf(from)}`);
  if (url.origin !== ORIGIN || url.protocol !== 'https:') return null;
  const target = decodeURIComponent(url.pathname).slice(1);
  return target === '' || target.endsWith('/') ? `${target}index.html` : target;
}
const alternatesOf = (html) => Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]));
const buttonsOf = (html) => {
  const group = /<div class="lang" role="group"[^>]*>([\s\S]*?)<\/div>/.exec(html);
  return group ? [...group[1].matchAll(/<(a|button)\b([^>]*)>([^<]*)</g)].map((m) => ({ tag: m[1], attributes: m[2], label: m[3] })) : null;
};

test('the_site_serves_its_three_languages_and_no_page_is_empty', () => {
  assert.ok(PAGES.length >= 55, `${PAGES.length} pages found`);
  for (const lang of SERVED) assert.ok(PAGES.includes(`${HOME[lang].slice(1)}index.html`), `${lang}: a language is served when its home page exists`);
  for (const wanted of ['ja/index.html', 'ja/about/index.html', 'ja/it-departments/index.html', 'ja/versions/index.html', 'ja/templates/index.html']) assert.ok(PAGES.includes(wanted), wanted);
  assert.ok(fs.existsSync(path.join(site, 'ja', 'versions', 'feed.xml')), 'the feed of the Japanese versions');
  for (const file of PAGES) {
    const html = read(file);
    const main = /<main[\s\S]*?<\/main>/.exec(html);
    assert.ok(main, `${file}: a main part`);
    assert.ok(main[0].replace(/<[^>]+>/g, '').replace(/\s+/g, '').length > 150, `${file}: the page is not empty`);
    assert.ok(!html.includes('undefined') || file.includes('templates') || file.includes('modeles'), `${file}: nothing undefined written`);
    assert.ok(!html.includes('\r'), `${file}: LF only`);
    assert.ok(!/[\u2014\u2015]/.test(html), `${file}: no em dash`);
  }
});

test('the_alternates_of_the_head_are_absolute_reciprocal_and_lead_to_pages_there', () => {
  let twins = 0;
  for (const file of PAGES) {
    const html = read(file);
    const alternates = alternatesOf(html);
    if (LEGAL.includes(file)) {
      assert.deepEqual(alternates, {}, `${file}: one address for every language, no alternate`);
      continue;
    }
    const lang = /<html lang="(\w+)"/.exec(html)[1];
    assert.ok(SERVED.includes(lang), `${file}: language ${lang}`);
    assert.equal(alternates[lang], `${ORIGIN}${addressOf(file)}`, `${file}: the page names itself`);
    assert.equal(alternates['x-default'], alternates.en, `${file}: x-default is the English page`);
    for (const [code, url] of Object.entries(alternates)) {
      assert.ok(url.startsWith(`${ORIGIN}/`), `${file}: ${code} is an absolute https address`);
      const target = fileOf(url, file);
      assert.ok(PAGES.includes(target), `${file}: hreflang ${code} leads to ${url}, a page of the site`);
      if (code !== 'x-default') assert.equal(/<html lang="(\w+)"/.exec(read(target))[1], code, `${file}: ${url} is in ${code}`);
      assert.deepEqual(alternatesOf(read(target)), alternates, `${file} and ${target}: the same set on each twin`);
    }
    assert.ok(alternates.fr && alternates.en, `${file}: French and English are complete`);
    if (alternates.ja) twins += 1;
  }
  assert.ok(twins >= 33, `${twins} pages with a Japanese twin: 11 pages in three languages`);
  // The pages the Japanese does not have carry no alternate to it
  for (const file of ['logiciel-diagramme-couloirs-gratuit-hors-ligne/index.html', 'en/free-swimlane-diagram-software-offline/index.html', 'modeles/production/index.html', 'en/templates/production/index.html']) {
    assert.equal(alternatesOf(read(file)).ja, undefined, `${file}: no Japanese twin, no alternate`);
  }
});

test('each_page_has_one_button_per_language_to_its_twin_or_to_a_home', () => {
  for (const file of PAGES) {
    const html = read(file);
    const buttons = buttonsOf(html);
    assert.ok(buttons, `${file}: the group of the languages`);
    assert.deepEqual(buttons.map((b) => b.label), SERVED.map((code) => code.toUpperCase()), `${file}: one button per language served, in their order`);
    if (LEGAL.includes(file)) {
      // One file for every language: buttons, each with the home page of its language
      buttons.forEach((button, index) => {
        assert.equal(button.tag, 'button', file);
        assert.ok(button.attributes.includes(`data-lang="${SERVED[index]}"`), `${file}: data-lang`);
        const home = /data-home="([^"]*)"/.exec(button.attributes);
        assert.ok(home && fileOf(home[1], file) === `${HOME[SERVED[index]].slice(1)}index.html`, `${file}: data-home of ${SERVED[index]}`);
      });
      continue;
    }
    const lang = /<html lang="(\w+)"/.exec(html)[1];
    const alternates = alternatesOf(html);
    buttons.forEach((button, index) => {
      const code = SERVED[index];
      const href = /href="([^"]*)"/.exec(button.attributes)[1];
      const target = fileOf(href, file);
      assert.ok(PAGES.includes(target), `${file}: the button ${code} leads to ${href}, a page of the site`);
      assert.equal(button.attributes.includes('aria-current="page"'), code === lang, `${file}: the current language is ${lang}`);
      if (code !== lang) assert.ok(button.attributes.includes(`hreflang="${code}"`), `${file}: the button names the language of its target`);
      const address = `/${target.replace(/index\.html$/, '')}`;
      if (alternates[code]) {
        assert.equal(`${ORIGIN}${address}`, alternates[code], `${file}: the button ${code} leads to the twin`);
        return;
      }
      // No twin: the home of the section in that language where there is one (the gallery), else the home of the language
      const section = /^(?:modeles|en\/templates|ja\/templates)\//.test(file) ? { fr: '/modeles/', en: '/en/templates/', ja: '/ja/templates/' }[code] : HOME[code];
      assert.equal(address, section, `${file}: without twin, the button ${code} leads to ${section}`);
    });
  }
});

test('no_local_link_of_a_page_is_dead', () => {
  let links = 0;
  for (const file of PAGES) {
    for (const m of read(file).matchAll(/\s(?:href|src)="([^"#][^"]*)"/g)) {
      if (/^(mailto:|data:)/.test(m[1])) continue;
      const target = fileOf(m[1], file);
      if (target === null) continue;
      links += 1;
      assert.ok(fs.existsSync(path.join(site, ...target.split('/'))), `${file}: ${m[1]} leads to ${target}, absent`);
    }
  }
  assert.ok(links > 500, `${links} local links checked`);
});

test('a_japanese_page_links_to_its_own_pages_and_says_when_a_page_is_in_english', () => {
  for (const file of PAGES.filter((name) => name.startsWith('ja/'))) {
    const html = read(file);
    assert.ok(html.includes('<html lang="ja">'), file);
    for (const m of html.matchAll(/<a\b([^>]*)href="([^"#][^"]*)"([^>]*)>([^<]*)</g)) {
      const target = fileOf(m[2], file);
      if (target === null || !target.endsWith('.html') || /hreflang="(fr|en)" lang=/.test(m[1] + m[3]) || /class="lang"/.test(m[0])) continue;
      const button = /hreflang="(fr|en|ja)"/.test(m[1] + m[3]) && ['FR', 'EN', 'JA'].includes(m[4]);
      if (button) continue;
      if (LEGAL.includes(target.split('?')[0])) assert.ok(m[2].endsWith('?lang=ja') || !m[2].includes('?'), `${file}: ${m[2]} keeps the Japanese`);
      else if (target.startsWith('en/')) assert.ok(m[4].endsWith('（英語）'), `${file}: the label of ${m[2]}, a page in English, says so: ${m[4]}`);
      else assert.ok(target.startsWith('ja/'), `${file}: ${m[2]} stays under ja/`);
    }
    // The legal pages open in Japanese from a Japanese page
    for (const m of html.matchAll(/href="[^"]*(?:mentions-legales|confidentialite)\.html([^"]*)"/g)) assert.equal(m[1], '?lang=ja', `${file}: legal link with ?lang=ja`);
    assert.ok(/<p class="foot-copy foot-translation">[^<]+<a href="https:\/\/[^"]+">[^<]+<\/a><\/p>/.test(html), `${file}: the line that says how the page was translated, and where to report`);
  }
});

test('the_sitemap_names_each_page_once_and_no_reading_choice', () => {
  const locs = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(new Set(locs).size, locs.length, 'no address twice');
  assert.ok(locs.every((url) => !url.includes('?')), 'no ?lang= in the sitemap');
  for (const file of PAGES) assert.ok(locs.includes(`${ORIGIN}${addressOf(file)}`), `sitemap.xml: ${addressOf(file)}`);
  assert.equal(locs.filter((url) => url.startsWith(`${ORIGIN}/ja/`)).length, 13, 'thirteen Japanese pages');
  assert.ok(!read('sitemap.xml').includes('\r'));
});
