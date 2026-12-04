// a-propos.test.cjs
// Tests of the page that says who is behind Topogenia (a-propos/ and en/about/): its addresses and twins, its structured data read word for word in the visible text, the author's card shared with the home pages, the link from every page of the site, the sitemap and llms.txt. Run from the site root: node --test outils/*.test.cjs

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { CSP } = require('./versions.cjs');
const blog = require('./blog.cjs');

const site = path.resolve(__dirname, '..');
const read = (relative) => fs.readFileSync(path.join(site, ...relative.split('/')), 'utf8');
const PERSON = 'https://topogenia.com/#peter-barcauti';
const PAGES = {
  fr: {
    file: 'a-propos/index.html', url: 'https://topogenia.com/a-propos/', job: 'Architecte logiciel',
    title: 'Qui a créé Topogenia ? Auteur, éditeur, propriétaire · Topogenia',
    description: 'Topogenia est un logiciel indépendant, créé, développé et édité par Peter Barcauti, qui en est l\'auteur et le propriétaire. Licences et contact.',
  },
  en: {
    file: 'en/about/index.html', url: 'https://topogenia.com/en/about/', job: 'Software architect',
    title: 'Who created Topogenia? Author, publisher, owner · Topogenia',
    description: 'Topogenia is independent software, created, developed and published by Peter Barcauti, its author and owner. Licences and contact.',
  },
};

const unesc = (text) => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&');
const attr = (html, re) => { const m = re.exec(html); return m ? unesc(m[1]) : null; };
const blocks = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
const card = (html, type) => blocks(html).find((b) => b['@type'] === type);
/** The text a reader sees in the main part: tags removed, entities decoded, spaces folded. */
const visible = (html) => unesc(/<main[\s\S]*?<\/main>/.exec(html)[0].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ');
const headings = (html) => [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => unesc(m[1].replace(/<[^>]+>/g, '')).trim());

/** The pages of the site, as paths relative to its root (the paused blog left out). */
function pagesOfTheSite(dir = site, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return ['.git', 'node_modules', 'blog', 'outils', 'assets'].includes(entry.name) ? [] : pagesOfTheSite(path.join(dir, entry.name), `${prefix}${entry.name}/`);
    return entry.name.endsWith('.html') ? [`${prefix}${entry.name}`] : [];
  });
}

test('each_page_has_its_address_its_twin_and_its_texts', () => {
  for (const [lang, p] of Object.entries(PAGES)) {
    const html = read(p.file);
    const other = PAGES[lang === 'fr' ? 'en' : 'fr'];
    assert.ok(html.startsWith('<!doctype html>\n'), `${lang}: doctype first`);
    assert.ok(html.includes(`<html lang="${lang}">`), `${lang}: language of the page`);
    assert.ok(html.includes(`<meta http-equiv="Content-Security-Policy" content="${CSP}">`), `${lang}: the policy of the other pages`);
    assert.equal(attr(html, /<title>([^<]*)<\/title>/), p.title);
    assert.equal(attr(html, /<meta name="description" content="([^"]*)"/), p.description);
    assert.equal(attr(html, /<meta property="og:description" content="([^"]*)"/), p.description);
    assert.ok([...p.description].length <= 160, `${lang}: meta description of 160 characters at most`);
    assert.equal(attr(html, /<meta name="author" content="([^"]*)"/), 'Peter Barcauti');
    assert.equal(attr(html, /<link rel="canonical" href="([^"]*)"/), p.url);
    assert.equal(attr(html, /<meta property="og:url" content="([^"]*)"/), p.url);
    assert.equal(attr(html, new RegExp(`<link rel="alternate" hreflang="${lang}" href="([^"]*)"`)), p.url);
    assert.equal(attr(html, new RegExp(`<link rel="alternate" hreflang="${lang === 'fr' ? 'en' : 'fr'}" href="([^"]*)"`)), other.url);
    assert.equal(attr(html, /<link rel="alternate" hreflang="x-default" href="([^"]*)"/), PAGES.en.url, `${lang}: x-default is the English page, as on the other pages`);
    assert.ok(!html.includes('\r'), `${lang}: LF only`);
  }
});

test('the_structured_data_says_word_for_word_what_the_page_shows', () => {
  for (const [lang, p] of Object.entries(PAGES)) {
    const html = read(p.file);
    const faq = card(html, 'FAQPage');
    assert.equal(faq.inLanguage, lang);
    assert.equal(faq.url, p.url);
    assert.equal(faq.about['@id'], PERSON);
    assert.equal(faq.mainEntity.length, 5, `${lang}: author, development, publisher, owner, licence`);
    const titles = headings(html);
    const text = visible(html);
    for (const question of faq.mainEntity) {
      assert.ok(titles.includes(question.name), `${lang}: the question is a heading of the page: ${question.name}`);
      assert.ok(text.includes(question.acceptedAnswer.text), `${lang}: the answer is in the visible text: ${question.acceptedAnswer.text.slice(0, 50)}`);
    }
  }
});

test('the_authors_card_is_the_one_of_the_home_pages', () => {
  const home = { fr: 'index.html', en: 'en/index.html' };
  for (const [lang, p] of Object.entries(PAGES)) {
    const person = card(read(p.file), 'Person');
    assert.deepEqual(person, card(read(home[lang]), 'Person'), `${lang}: same card as the home page`);
    assert.equal(person['@id'], PERSON);
    assert.equal(person.name, 'Peter Barcauti');
    assert.equal(person.jobTitle, p.job);
    const software = card(read(home[lang]), 'SoftwareApplication');
    for (const key of ['author', 'creator', 'publisher', 'copyrightHolder', 'maintainer']) assert.equal(software[key]['@id'], PERSON, `${lang}: ${key} of the software`);
  }
});

test('every_page_of_the_site_leads_to_the_about_page_of_its_language', () => {
  const own = Object.values(PAGES).map((p) => p.file);
  const pages = pagesOfTheSite().filter((file) => !own.includes(file));
  assert.ok(pages.length >= 44, `${pages.length} pages found`);
  for (const file of pages) {
    const html = read(file);
    const foot = /<footer[\s\S]*?<\/footer>/.exec(html);
    assert.ok(foot, `${file}: a footer`);
    const base = `https://topogenia.com/${file.replace(/index\.html$/, '')}`;
    const targets = [...foot[0].matchAll(/href="([^"]+)"/g)].map((m) => new URL(m[1], base).pathname);
    const lang = /<html lang="(\w+)"/.exec(html)[1];
    // The two legal pages carry both languages in one file
    const expected = html.includes('data-lang-block="en"') ? ['/a-propos/', '/en/about/'] : [lang === 'en' ? '/en/about/' : '/a-propos/'];
    for (const target of expected) assert.ok(targets.includes(target), `${file}: a link to ${target} in the footer`);
  }
});

test('the_home_pages_name_the_author_and_lead_to_the_page', () => {
  const fr = read('index.html');
  const en = read('en/index.html');
  assert.ok(fr.includes('<a href="a-propos/" data-i18n="foot.about.p">Topogenia est créé et édité par Peter Barcauti.</a>'));
  assert.ok(en.includes('<a href="about/" data-i18n="foot.about.p">Topogenia is created and published by Peter Barcauti.</a>'));
  assert.ok(!en.includes('a-propos/'), 'the English home page leads to the English page only');
});

test('the_sitemap_and_llms_carry_both_pages_once', () => {
  const sitemap = read('sitemap.xml');
  const llms = read('llms.txt');
  const built = blog.llms({ fr: [], en: [] }, {});
  for (const p of Object.values(PAGES)) {
    assert.equal(sitemap.split(`<loc>${p.url}</loc>`).length - 1, 1, `sitemap.xml: ${p.url}`);
    assert.equal(llms.split(`(${p.url})`).length - 1, 1, `llms.txt: ${p.url}`);
    assert.equal(built.split(`(${p.url})`).length - 1, 1, `blog.cjs writes ${p.url} in llms.txt`);
  }
  assert.ok(llms.includes('- [Qui est derrière Topogenia ?](https://topogenia.com/a-propos/): l\'auteur, l\'éditeur et le propriétaire de Topogenia : Peter Barcauti'));
  assert.ok(llms.includes('- [Who is behind Topogenia?](https://topogenia.com/en/about/): the author, publisher and owner of Topogenia: Peter Barcauti'));
});
