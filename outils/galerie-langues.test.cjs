// galerie-langues.test.cjs
// Tests of the gallery generator for a partial language (decision 146): French and English on every domain, another language declared by domain whole or not at all, served only when a domain declares it, no empty page nor collection, no hreflang nor button towards a missing page, its texts as rows of the table. Run from the site root: node --test outils/*.test.cjs

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const galerie = require('./galerie.cjs');
const { DATA, fixture, everything, esc, declare, JA, partial, ZH_ROW, pagesOf, languageButtons, mainOf } = require('./galerie-essais-commun.cjs');

// ---------- a partial language (decision 146) ----------

test('a_partial_language_writes_no_collection_and_no_folder_for_the_other_domains', () => {
  const f = fixture({ partial: { ja: ['alpha'] } });
  const files = galerie.buildFiles({ modelsDir: f.modelsDir, data: JA });
  assert.deepEqual(Object.keys(files).filter((name) => name.startsWith('ja/')).sort(), ['ja/templates/alpha/alpha.ja.pmaps', 'ja/templates/alpha/one.ja.pmap', 'ja/templates/alpha/sha256.txt', 'ja/templates/alpha/two.ja.pmap']);
  const collection = JSON.parse(files['ja/templates/alpha/alpha.ja.pmaps']);
  assert.equal(collection.name, 'Alpha collection ja');
  assert.deepEqual(collection.processes.map((p) => p.project.language), ['ja', 'ja']);
  // The French and English files are those of the gallery without the partial language, byte for byte.
  const without = galerie.buildFiles({ modelsDir: fixture().modelsDir, data: DATA });
  assert.deepEqual(Object.keys(files).filter((name) => !name.startsWith('ja/')).sort(), Object.keys(without).sort());
  for (const name of Object.keys(without)) assert.ok(Buffer.from(files[name]).equals(Buffer.from(without[name])), name);
  // Written, then built: no folder and no page of beta in Japanese.
  galerie.writeAll(f.site, files);
  assert.ok(!fs.existsSync(path.join(f.site, 'ja', 'templates', 'beta')));
  const pages = galerie.buildPages({ site: f.site, imagesDir: f.imagesDir, data: JA });
  assert.deepEqual(pagesOf(pages).map(([name]) => name).filter((name) => name.startsWith('ja/')).sort(), ['ja/templates/alpha/index.html', 'ja/templates/index.html']);
  assert.ok(!Object.keys(pages).some((name) => name.startsWith('ja/templates/beta/')));
});

test('the_home_of_a_partial_language_lists_its_domains_only_and_links_to_the_english_home', () => {
  const { pages } = partial();
  const home = pages['ja/templates/index.html'];
  assert.ok(home.includes('<html lang="ja">'));
  const main = mainOf(home);
  assert.deepEqual([...main.matchAll(/href="([^"]*)"/g)].map((m) => m[1]), ['/ja/templates/alpha/', '/en/templates/'], 'its domain, then the English home');
  assert.ok(main.includes(`>${esc('Alpha EN ja')}</a>`), 'the name of the domain in the language');
  assert.ok(main.includes(galerie.LANGS.ja.count(2)), 'the count of its models');
  assert.match(galerie.LANGS.ja.englishHome, /\S/);
  assert.ok(main.includes(`<a href="/en/templates/" hreflang="en">${esc(galerie.LANGS.ja.englishHome)}</a>`), 'the link to the English home, its text from the table');
});

test('the_french_and_english_homes_carry_no_link_to_the_english_home', () => {
  assert.equal(galerie.LANGS.fr.englishHome, undefined, 'a full language has no such line');
  assert.equal(galerie.LANGS.en.englishHome, undefined);
  const withJapanese = partial().pages;
  assert.ok(mainOf(withJapanese['ja/templates/index.html']).includes('href="/en/templates/"'), 'the partial home has it');
  for (const pages of [everything().pages, withJapanese]) {
    for (const file of ['modeles/index.html', 'en/templates/index.html']) {
      assert.ok(!mainOf(pages[file]).includes('href="/en/templates/"'), file);
      assert.ok(!pages[file].includes(galerie.LANGS.ja.englishHome), file);
    }
  }
});

test('a_hreflang_only_leads_to_a_page_that_exists', () => {
  for (const { pages } of [everything(), partial()]) {
    const exist = new Set(pagesOf(pages).map(([name]) => `/${name.slice(0, -'index.html'.length)}`));
    for (const [name, html] of pagesOf(pages)) {
      for (const [tag] of html.matchAll(/<(?:link|a)\b[^>]*\bhreflang="[^"]*"[^>]*>/g)) {
        const href = /\bhref="([^"]*)"/.exec(tag)[1].replace('https://topogenia.com', '');
        assert.ok(exist.has(href), `${name}: ${tag}`);
      }
    }
  }
  const { pages } = partial();
  const alternates = (html) => [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => `${m[1]} ${m[2]}`);
  for (const file of ['modeles/alpha-fr/index.html', 'en/templates/alpha/index.html', 'ja/templates/alpha/index.html']) {
    assert.deepEqual(alternates(pages[file]), ['fr https://topogenia.com/modeles/alpha-fr/', 'en https://topogenia.com/en/templates/alpha/', 'ja https://topogenia.com/ja/templates/alpha/', 'x-default https://topogenia.com/en/templates/alpha/'], file);
  }
  for (const file of ['modeles/beta-fr/index.html', 'en/templates/beta/index.html']) {
    assert.deepEqual(alternates(pages[file]), ['fr https://topogenia.com/modeles/beta-fr/', 'en https://topogenia.com/en/templates/beta/', 'x-default https://topogenia.com/en/templates/beta/'], file);
  }
  for (const file of ['modeles/index.html', 'en/templates/index.html', 'ja/templates/index.html']) {
    assert.deepEqual(alternates(pages[file]), ['fr https://topogenia.com/modeles/', 'en https://topogenia.com/en/templates/', 'ja https://topogenia.com/ja/templates/', 'x-default https://topogenia.com/en/templates/'], file);
  }
});

test('the_button_of_a_partial_language_leads_to_its_home_from_the_root_of_the_site', () => {
  const { pages } = partial();
  for (const file of ['modeles/beta-fr/index.html', 'en/templates/beta/index.html']) {
    assert.ok(languageButtons(pages[file]).includes('<a href="/ja/templates/" hreflang="ja">JA</a>'), `${file}: the home of the language, from the root`);
  }
  assert.ok(languageButtons(pages['modeles/alpha-fr/index.html']).includes('<a href="/ja/templates/alpha/" hreflang="ja">JA</a>'), 'its twin where it exists');
  assert.ok(languageButtons(pages['modeles/index.html']).includes('<a href="/ja/templates/" hreflang="ja">JA</a>'), 'the home of the language from a home');
  const japanese = languageButtons(pages['ja/templates/alpha/index.html']);
  assert.ok(japanese.includes('<a href="/modeles/alpha-fr/" hreflang="fr">FR</a>') && japanese.includes('<a href="/en/templates/alpha/" hreflang="en">EN</a>'));
  assert.ok(japanese.includes('<a href="/ja/templates/alpha/" hreflang="ja" aria-current="page">JA</a>'));
  for (const [name, html] of pagesOf(pages)) {
    const hrefs = [...languageButtons(html).matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
    assert.equal(hrefs.length, 3, `${name}: three buttons`);
    for (const href of hrefs) assert.ok(href.startsWith('/') && !href.startsWith('//'), `${name}: ${href} from the root of the site`);
  }
});

test('when_the_guide_file_exists_a_served_language_without_its_entry_stops_the_build', () => {
  const guide = { fr: [{ title: 'Titre', paragraphs: ['Texte'] }], en: [{ title: 'Title', paragraphs: ['Text'] }] };
  const f = fixture({ partial: { ja: ['alpha'] } });
  galerie.writeAll(f.site, galerie.buildFiles({ modelsDir: f.modelsDir, data: JA }));
  const build = (entries) => galerie.buildPages({ site: f.site, imagesDir: f.imagesDir, data: JA, guide: entries });
  assert.throws(() => build(guide), (error) => /mode-d-emploi/.test(error.message) && /\bja\b/.test(error.message));
  assert.throws(() => build({ ...guide, ja: [] }), /\bja\b/, 'an empty entry is no entry');
  const pages = build({ ...guide, ja: [{ title: 'Title ja', paragraphs: ['Text ja'] }] });
  assert.ok(pages['ja/templates/index.html'].includes('<h2>Title ja</h2>'));
  // Without the file, as in 3.5.0, nothing is required.
  assert.ok(build(undefined)['ja/templates/index.html']);
});

test('a_language_no_domain_declares_is_not_served_and_needs_no_guide_entry', () => {
  assert.ok(galerie.LANGS.ja && galerie.LANGS.ja.englishHome, 'the table has its Japanese line, a partial one');
  const guide = { fr: [{ title: 'Titre', paragraphs: ['Texte'] }], en: [{ title: 'Title', paragraphs: ['Text'] }] };
  const { f, pages } = everything(fixture(), { guide });
  assert.ok(!Object.keys(galerie.buildFiles({ modelsDir: f.modelsDir, data: DATA })).some((name) => name.startsWith('ja/')), 'no file');
  assert.ok(!Object.keys(pages).some((name) => name.startsWith('ja/')), 'no page');
  assert.ok(!fs.existsSync(path.join(f.site, 'ja')), 'no folder');
  for (const [name, html] of [...pagesOf(pages), ['sitemap.xml', pages['sitemap.xml']]]) assert.ok(!html.includes('/ja/') && !html.includes('hreflang="ja"'), name);
  // A second partial language of the table, declared by no domain: not served either.
  const zh = everything(fixture(), { guide, langs: { ...galerie.LANGS, zh: ZH_ROW() } }).pages;
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(pages).sort());
});

test('a_domain_with_names_collection_or_models_of_a_language_without_the_two_others_stops_the_build', () => {
  const f = fixture({ partial: { ja: ['alpha'] } });
  const stops = (data, modelsDir = f.modelsDir) => assert.throws(() => galerie.buildFiles({ modelsDir, data }), (error) => /alpha/.test(error.message) && /\bja\b/.test(error.message), JSON.stringify(data.domains[0]));
  const nameOnly = structuredClone(JA);
  delete nameOnly.domains[0].collection.ja;
  stops(nameOnly);
  assert.throws(() => galerie.checkData(nameOnly), /alpha/);
  const collectionOnly = structuredClone(JA);
  delete collectionOnly.domains[0].names.ja;
  stops(collectionOnly);
  stops(JA, fixture().modelsDir); // its name and its collection without its models: no empty collection
  stops(DATA); // its models without its name and its collection
  assert.ok(galerie.buildFiles({ modelsDir: f.modelsDir, data: JA })['ja/templates/alpha/alpha.ja.pmaps'], 'the three together pass');
});

test('a_domain_whose_models_of_a_language_are_not_the_french_ones_name_for_name_stops_the_build', () => {
  const f = fixture({ partial: { ja: ['alpha'] } });
  fs.rmSync(path.join(f.modelsDir, 'alpha', 'two.ja.pmap'));
  assert.throws(() => galerie.buildFiles({ modelsDir: f.modelsDir, data: JA }), (error) => /alpha/.test(error.message) && /two/.test(error.message));
  const g = fixture({ partial: { ja: ['alpha'] } });
  fs.renameSync(path.join(g.modelsDir, 'alpha', 'two.ja.pmap'), path.join(g.modelsDir, 'alpha', 'deux.ja.pmap'));
  assert.throws(() => galerie.buildFiles({ modelsDir: g.modelsDir, data: JA }), (error) => /alpha/.test(error.message) && /deux/.test(error.message));
});

test('a_language_declared_by_a_domain_without_its_row_in_the_table_stops_the_build', () => {
  const de = declare(DATA, 'de', ['alpha']);
  const f = fixture({ partial: { de: ['alpha'] } });
  const unknown = (error) => /alpha/.test(error.message) && /« de »/.test(error.message);
  assert.throws(() => galerie.checkData(de), unknown);
  assert.throws(() => galerie.buildFiles({ modelsDir: f.modelsDir, data: de }), unknown);
  assert.throws(() => galerie.buildPages({ site: f.site, imagesDir: f.imagesDir, data: de }), unknown);
  assert.throws(() => galerie.buildFiles({ modelsDir: f.modelsDir, data: DATA }), unknown, 'its models alone, without a row either');
  // With its row, the same declaration passes.
  const langs = { ...galerie.LANGS, de: { ...ZH_ROW(), locale: 'de_DE', root: 'de/vorlagen/' } };
  assert.ok(galerie.buildFiles({ modelsDir: f.modelsDir, data: de, langs })['de/vorlagen/alpha/alpha.de.pmaps']);
});

test('the_rule_holds_for_two_partial_languages', () => {
  const langs = { ...galerie.LANGS, zh: ZH_ROW() };
  const data = declare(declare(DATA, 'ja', ['alpha']), 'zh', ['beta']);
  const f = fixture({ partial: { ja: ['alpha'], zh: ['beta'] } });
  const files = galerie.buildFiles({ modelsDir: f.modelsDir, data, langs });
  assert.deepEqual(Object.keys(files).filter((name) => /^(?:ja|zh)\//.test(name)).sort(), [
    'ja/templates/alpha/alpha.ja.pmaps', 'ja/templates/alpha/one.ja.pmap', 'ja/templates/alpha/sha256.txt', 'ja/templates/alpha/two.ja.pmap',
    'zh/templates/beta/beta.zh.pmaps', 'zh/templates/beta/sha256.txt', 'zh/templates/beta/three.zh.pmap',
  ]);
  const { pages } = everything(f, { data, langs });
  assert.deepEqual(pagesOf(pages).map(([name]) => name).sort(), [
    'en/templates/alpha/index.html', 'en/templates/beta/index.html', 'en/templates/index.html',
    'ja/templates/alpha/index.html', 'ja/templates/index.html',
    'modeles/alpha-fr/index.html', 'modeles/beta-fr/index.html', 'modeles/index.html',
    'zh/templates/beta/index.html', 'zh/templates/index.html',
  ]);
  for (const [lang, own, other] of [['ja', 'alpha', 'beta'], ['zh', 'beta', 'alpha']]) {
    const home = mainOf(pages[`${lang}/templates/index.html`]);
    assert.ok(home.includes(`href="/${lang}/templates/${own}/"`) && !home.includes(`/${other}/`), `${lang}: its domain only`);
    assert.ok(home.includes(`<a href="/en/templates/" hreflang="en">${esc(langs[lang].englishHome)}</a>`), `${lang}: the English home`);
    assert.ok(languageButtons(pages[`modeles/${other}-fr/index.html`]).includes(`<a href="/${lang}/templates/" hreflang="${lang}">${lang.toUpperCase()}</a>`), `${lang}: the button on ${other}`);
    assert.ok(!pages[`modeles/${other}-fr/index.html`].includes(`hreflang="${lang}" href=`), `${lang}: no alternate on ${other}`);
    assert.ok(pages[`modeles/${own}-fr/index.html`].includes(`<link rel="alternate" hreflang="${lang}" href="https://topogenia.com/${lang}/templates/${own}/">`), `${lang}: the alternate on ${own}`);
  }
  const locs = [...pages['sitemap.xml'].matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, 2 + 10, 'two lines of the site, four homes and six pages of domains');
});

test('pages_without_images_pass_with_a_partial_language', () => {
  const f = fixture({ images: false, partial: { ja: ['alpha'] } });
  galerie.writeAll(f.site, galerie.buildFiles({ modelsDir: f.modelsDir, data: JA }));
  assert.throws(() => galerie.buildPages({ site: f.site, imagesDir: f.imagesDir, data: JA }), /one\.ja\.png/);
  const pages = galerie.buildPages({ site: f.site, imagesDir: f.imagesDir, data: JA, skipMissingImages: true });
  assert.ok(pages['ja/templates/alpha/index.html'] && !pages['ja/templates/alpha/index.html'].includes('<img'));
  // The list that `pages --sans-image` prints reads the folder of each language served on each domain, and no other.
  assert.deepEqual(galerie.missingImages(f.site, JA, pages).sort(), [
    'en/templates/alpha/one.en.png', 'en/templates/alpha/two.en.png', 'en/templates/beta/three.en.png',
    'ja/templates/alpha/one.ja.png', 'ja/templates/alpha/two.ja.png',
    'modeles/alpha-fr/one.fr.png', 'modeles/alpha-fr/two.fr.png', 'modeles/beta-fr/three.fr.png',
  ]);
  const g = fixture({ partial: { ja: ['alpha'] } });
  assert.deepEqual(galerie.missingImages(g.site, JA, everything(g, { data: JA }).pages), [], 'every image there');
});

test('a_gallery_without_a_partial_language_is_built_as_in_3_5_0', () => {
  assert.ok(galerie.LANGS.ja, 'the table has its Japanese line');
  const guide = { fr: [{ title: 'Titre', paragraphs: ['Texte'] }], en: [{ title: 'Title', paragraphs: ['Text'] }] };
  const { pages } = everything(fixture(), { guide });
  assert.ok(!('ja/templates/index.html' in pages), 'no Japanese home');
  for (const [name, html] of pagesOf(pages)) assert.ok(!html.includes('>JA</a>') && !html.includes('hreflang="ja"'), `${name}: no JA button, no Japanese alternate`);
  const locs = [...pages['sitemap.xml'].matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, 2 + 6);
  // Byte for byte the gallery of the table without its Japanese line.
  const before = everything(fixture(), { guide, langs: { fr: galerie.LANGS.fr, en: galerie.LANGS.en } }).pages;
  assert.deepEqual(Object.keys(pages).sort(), Object.keys(before).sort());
  for (const name of Object.keys(before)) assert.ok(Buffer.from(pages[name]).equals(Buffer.from(before[name])), name);
});

test('the_footer_of_each_language_takes_every_label_from_the_table', () => {
  const langs = { ...galerie.LANGS, zh: ZH_ROW() };
  const data = declare(declare(DATA, 'ja', ['alpha']), 'zh', ['beta']);
  const { pages } = everything(fixture({ partial: { ja: ['alpha'], zh: ['beta'] } }), { data, langs });
  const seen = new Set();
  for (const [name, html] of pagesOf(pages)) {
    const lang = /<html lang="([a-z]+)">/.exec(html)[1];
    const t = langs[lang];
    seen.add(lang);
    const foot = /<footer[\s\S]*?<\/footer>/.exec(html)[0];
    for (const [href, label] of [[t.aboutHref, t.about], [t.legalHref, t.legal], [t.versionsHref, t.versions], [t.itHref, t.it]]) {
      assert.match(label, /\S/, `${lang}: a label in the table`);
      assert.ok(foot.includes(`<a href="${href}">${label}</a>`), `${name}: ${label}`);
    }
    assert.equal(foot.replace(/<[^>]+>/g, '').trim(), `${t.siteRights} 2026 camille · ${t.about} · ${t.legal} · ${t.versions} · ${t.it}`, `${name}: nothing else`);
  }
  assert.deepEqual([...seen].sort(), ['en', 'fr', 'ja', 'zh']);
  // The label of the versions is read in the table, not written in the code.
  const renamed = { ...galerie.LANGS, fr: { ...galerie.LANGS.fr, versions: 'Les versions' } };
  assert.ok(everything(fixture(), { langs: renamed }).pages['modeles/index.html'].includes('<a href="/versions/">Les versions</a>'));
});
