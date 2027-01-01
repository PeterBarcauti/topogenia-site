// page-en.test.cjs
// Tests of the pages made from another one (outils/page-en.cjs and outils/pages-langue.cjs, decision 150): a page of a partial language is made from its English twin and a table of texts, never written by hand. A text without pair, a pair without text, a text found twice, an empty translation, a link or a code passage lost stop everything; the pages on disk are those the tool makes; a Japanese page keeps no English sentence; its structured data are those of its texts. Run from the site root: node --test "outils/*.test.cjs"

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const pages = require('./pages-langue.cjs');

const site = path.resolve(__dirname, '..');
const read = (relative) => fs.readFileSync(path.join(site, ...relative.split('/')), 'utf8');
const json = (relative) => JSON.parse(read(relative));
const TOPO = (() => { const context = { window: {} }; vm.runInNewContext(read('assets/i18n.js'), context); return context.window.TOPO; })();
const who = { author: 'camille', email: 'camille@example.org' };
const KEPT = ['Topogenia', 'PDF'];
const ctx = { who, kept: KEPT, where: 'essai', lang: 'ja' };
const made = (html, table) => pages.translate(html, table, ctx);

// ---------- the translation of a piece of page, a pure function ----------

test('a_block_takes_its_pair_and_keeps_its_tag_and_its_attributes', () => {
  const html = '<h2 id="licence">The licence</h2>\n<p class="lead">Free for everyone.</p>\n<ul>\n  <li>Exports a PDF</li>\n</ul>';
  const table = { textes: [{ en: 'The licence', ja: 'ライセンス' }, { en: 'Free for everyone.', ja: 'どなたでも無料です。' }, { en: 'Exports a PDF', ja: 'PDF を書き出します' }] };
  assert.equal(made(html, table), '<h2 id="licence">ライセンス</h2>\n<p class="lead">どなたでも無料です。</p>\n<ul>\n  <li>PDF を書き出します</li>\n</ul>');
});

test('a_link_keeps_the_tag_of_the_english_block_and_may_move_in_the_sentence', () => {
  const html = '<p>See the <a href="../versions/" class="x">versions</a> and the <a href="mailto:camille@example.org">camille@example.org</a> address of camille.</p>';
  assert.deepEqual(pages.toTokens('See the <a href="../versions/" class="x">versions</a>\n   and   camille', who), { text: 'See the <a1>versions</a1> and {auteur}', opens: ['<a href="../versions/" class="x">'] });
  const table = { textes: [{ en: 'See the <a1>versions</a1> and the <a2>{courriel}</a2> address of {auteur}.', ja: '{auteur} の連絡先は <a2>{courriel}</a2>、<a1>バージョン</a1>もご覧ください。' }] };
  assert.equal(made(html, table), '<p>camille の連絡先は <a href="mailto:camille@example.org">camille@example.org</a>、<a href="../versions/" class="x">バージョン</a>もご覧ください。</p>');
});

test('a_text_without_pair_a_pair_without_text_and_a_text_twice_stop_everything', () => {
  const pair = { en: 'Free for everyone.', ja: 'どなたでも無料です。' };
  assert.throws(() => made('<p>Free for everyone.</p><p>Another text.</p>', { textes: [pair] }), /texte anglais sans paire : Another text\./);
  assert.throws(() => made('<p>Free for everyone.</p>', { textes: [pair, { en: 'Gone.', ja: 'なし。' }] }), /1 texte\(s\) de la table absent\(s\) de la page, le premier : Gone\./);
  assert.throws(() => made('<p>Free for everyone.</p><li>Free for everyone.</li>', { textes: [pair] }), /texte trouvé deux fois dans la page/);
  assert.throws(() => made('<p>Free for everyone.</p>', { textes: [pair, pair] }), /deux fois dans la table/);
  assert.throws(() => made('<p>Free for everyone.</p>', { textes: [{ en: 'Free for everyone.', ja: ' ' }] }), /traduction vide/);
  assert.throws(() => made('<p>Free for everyone.</p>', { textes: [{ en: 'Free for everyone.' }] }), /traduction vide/);
});

test('a_translation_keeps_each_link_once_the_code_passages_and_the_name', () => {
  const html = '<p>Open <a href="x/">the page</a> with <code>--data</code> by camille.</p>';
  const en = 'Open <a1>the page</a1> with <code>--data</code> by {auteur}.';
  const stops = (ja, pattern) => assert.throws(() => made(html, { textes: [{ en, ja }] }), pattern, ja);
  assert.equal(made(html, { textes: [{ en, ja: '{auteur} の<a1>ページ</a1>を <code>--data</code> で開きます。' }] }), '<p>camille の<a href="x/">ページ</a>を <code>--data</code> で開きます。</p>');
  stops('{auteur} のページを <code>--data</code> で開きます。', /le lien <a1> attendu une fois/);
  stops('{auteur} の<a1>ページ</a1><a1>を</a1> <code>--data</code> で開きます。', /le lien <a1> attendu une fois/);
  stops('{auteur} の<a1>ページ</a1>と<a2>別</a2>を <code>--data</code> で開きます。', /lien sans son jumeau anglais/);
  stops('{auteur} の<a1>ページ</a1>を <code>--donnees</code> で開きます。', /les passages <code> ne sont pas ceux de l'anglais/);
  stops('{auteur} の<a1>ページ</a1>を開きます。', /les passages <code>/);
  stops('<a1>ページ</a1>を <code>--data</code> で開きます。', /\{auteur\} n'est pas repris/);
  stops('{auteur} の<a1>ページ</a1>を <code>--data</code> で<i>開きます</i>。', /balise <i>/);
});

test('a_block_of_kept_words_alone_stays_and_a_text_outside_the_blocks_needs_its_label', () => {
  assert.equal(made('<p>Topogenia</p><p>2026</p>', {}), '<p>Topogenia</p><p>2026</p>');
  assert.equal(made('<a class="skip" href="#main">Skip to content</a><span>Topogenia</span>', { libelles: [{ en: 'Skip to content', ja: '本文へ移動' }] }), '<a class="skip" href="#main">本文へ移動</a><span>Topogenia</span>');
  assert.throws(() => made('<a class="btn" href="../">Back to the site</a>', {}), /texte hors d'un bloc sans libellé : Back to the site/);
  assert.throws(() => made('<div><p>One <p>Two</p></p></div>', {}), /bloc imbriqué|sans paire/);
  assert.throws(() => made('<p>Some <i>text</i>.</p>', { textes: [{ en: 'Some <i>text</i>.', ja: 'テキスト。' }] }), /balise <i> hors de la liste/);
  assert.equal(made('<p>A borrowed <em>word</em>.</p>', { textes: [{ en: 'A borrowed <em>word</em>.', ja: '借りた言葉。' }] }), '<p>借りた言葉。</p>');
});

test('the_latin_words_left_are_those_outside_the_kept_list', () => {
  assert.deepEqual(pages.latinLeft('Topogenia は PDF と Excel を書き出します', KEPT), ['Excel']);
  assert.deepEqual(pages.latinLeft('{auteur} が作りました', KEPT), []);
  assert.deepEqual(pages.latinLeft('SHA-256 の値 12,500', ['SHA']), []);
  assert.equal(pages.visible('<p>a &amp; b <code>x --y</code> <a href="z">c</a></p>'), 'a & b c');
  assert.deepEqual(pages.skeleton('<p>Topogenia</p><p>Some text.</p><li>PDF</li><h2>A <a href="x">title</a></h2>', who, KEPT), [{ en: 'Some text.' }, { en: 'A <a1>title</a1>' }]);
});

// ---------- the pages of the site ----------

test('the_pages_on_disk_are_those_the_tool_makes', () => {
  const { files, served } = pages.buildAll(site);
  assert.deepEqual(served, ['fr', 'en', 'ja']);
  assert.deepEqual(Object.keys(files).sort(), ['confidentialite.html', 'en/index.html', 'ja/about/index.html', 'ja/index.html', 'ja/it-departments/index.html', 'ja/version-3-6/index.html', 'ja/version-3-7/index.html', 'sitemap.xml']);
  for (const [relative, content] of Object.entries(files)) {
    assert.ok(!content.includes('\r'), `${relative}: LF only`);
    assert.equal(read(relative), content, `${relative} : relancer node outils/page-en.cjs`);
  }
});

test('a_made_page_says_so_and_names_its_source', () => {
  const sources = { 'en/index.html': 'index.html', 'ja/index.html': 'index.html', 'ja/about/index.html': 'en/about/index.html', 'ja/it-departments/index.html': 'en/it-departments/index.html', 'ja/version-3-6/index.html': 'en/version-3-6/index.html', 'ja/version-3-7/index.html': 'en/version-3-7/index.html' };
  for (const [file, source] of Object.entries(sources)) {
    const lines = read(file).split('\n');
    assert.equal(lines[0], '<!doctype html>', file);
    assert.equal(lines[1], `<!-- ${file} -->`, file);
    assert.ok(lines[2].includes('outils/page-en.cjs') && lines[2].includes(source) && /ne pas (la )?modifier à la main/.test(lines[2]), `${file}: ${lines[2]}`);
  }
  assert.ok(/<!--[^>]*outils\/page-en\.cjs[^>]*-->/.test(read('confidentialite.html')), 'the privacy policy says its Japanese block is made');
});

test('a_japanese_page_keeps_no_english_sentence', () => {
  const kept = json('outils/textes/ja/mots-latins.json').mots;
  assert.deepEqual([...kept].sort((a, b) => a.localeCompare(b, 'en')), kept, 'the kept words are sorted');
  assert.equal(new Set(kept).size, kept.length);
  const author = /"@type": "Person"[\s\S]*?"name": "([^"]+)"/.exec(read('index.html'))[1];
  const texts = {
    'ja/about/index.html': /<body[\s\S]*<\/body>/.exec(read('ja/about/index.html'))[0],
    'ja/it-departments/index.html': /<body[\s\S]*<\/body>/.exec(read('ja/it-departments/index.html'))[0],
    'confidentialite.html': /<article lang="ja"[\s\S]*?<\/article>/.exec(read('confidentialite.html'))[0],
  };
  for (const [file, html] of Object.entries(texts)) {
    const text = pages.visible(html).split(author).join(' ').replace(/\S+@\S+/g, ' ').replace(/<a class="lang"[\s\S]*?<\/a>/g, ' ');
    assert.deepEqual(pages.latinLeft(text, [...kept, 'FR', 'EN', 'JA']), [], `${file}: Latin words outside outils/textes/ja/mots-latins.json`);
    assert.ok(/[\u3040-\u30FF]/.test(text) && (text.match(/[\u3040-\u30FF\u4E00-\u9FFF]/g) || []).length > 400, `${file}: a page in Japanese`);
    assert.ok(!/[\uFF61-\uFF9F]/.test(html), `${file}: no half-width katakana`);
    assert.ok(!/[\u2014\u2015]/.test(html), `${file}: no em dash`);
  }
  // No sentence of three English words in a row in the home page either
  const home = pages.visible(/<main[\s\S]*<\/main>/.exec(read('ja/index.html'))[0].replace(/<svg[\s\S]*?<\/svg>/g, ' '));
  assert.doesNotMatch(home, /\b(the|and|your|with|for) [a-z]+ [a-z]+/i, 'ja/index.html: an English sentence is left');
  assert.doesNotMatch(read('ja/index.html'), /<\/[a-z0-9]+> <[a-z0-9]+[^>]*\sdata-i18n=/, 'ja/index.html: a space between two texts side by side, in a writing without spaces');
  assert.match(read('en/index.html'), /<\/span> <em class="grad" data-i18n="hero\.title3">/, 'en/index.html keeps the space between the pieces of its title');
});

test('each_table_pairs_every_english_text_once_with_a_japanese_one', () => {
  for (const name of ['about', 'it-departments', 'confidentialite']) {
    const table = json(`outils/textes/ja/${name}.json`);
    const seen = new Set();
    for (const pair of [...(table.textes || []), ...(table.libelles || []), ...(table.faq || []), ...Object.values(table.meta || {})]) {
      assert.deepEqual(Object.keys(pair), ['en', 'ja'], `${name}: a pair is en then ja`);
      assert.ok(pair.ja.trim() !== '' && pair.ja === pair.ja.trim(), `${name}: ${pair.en.slice(0, 40)}`);
      assert.ok(!/[\u2014\u2015\uFF61-\uFF9F]/.test(pair.ja), `${name}: em dash or half-width katakana in ${pair.ja.slice(0, 40)}`);
      for (const token of ['{auteur}', '{courriel}']) assert.equal(pair.ja.split(token).length, pair.en.split(token).length, `${name}: ${token} in ${pair.en.slice(0, 40)}`);
      if ((table.textes || []).includes(pair)) { assert.ok(!seen.has(pair.en), `${name}: twice ${pair.en.slice(0, 40)}`); seen.add(pair.en); }
    }
    assert.ok(!read(`outils/textes/ja/${name}.json`).includes('\r'));
  }
  // The dictionary of the home page: the same keys in each language
  const keys = (lang) => Object.keys(TOPO[lang]).sort();
  const extra = keys('ja').filter((key) => !keys('en').includes(key));
  assert.deepEqual(keys('en').filter((key) => !keys('ja').includes(key)), [], 'a key of the English home page without Japanese');
  assert.ok(extra.length <= 2, `the Japanese block has only the optional keys of the drawing more: ${extra}`);
  assert.equal(TOPO.fallback, 'en');
  assert.equal(TOPO.stories.ja.length, TOPO.stories.en.length);
  TOPO.stories.ja.forEach((story, index) => {
    const twin = TOPO.stories.en[index];
    assert.equal(story.code, twin.code, 'the code of a story stays in Latin letters');
    assert.deepEqual(story.links, twin.links);
    assert.deepEqual(story.steps.map((step) => step.slice(0, 4)), twin.steps.map((step) => step.slice(0, 4)), 'the same steps at the same places');
    assert.deepEqual(story.lanes.map((lane) => lane.slice(1)), twin.lanes.map((lane) => lane.slice(1)));
  });
});

test('the_structured_data_of_a_japanese_page_are_its_texts', () => {
  const data = (file) => [...read(file).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const about = read('ja/about/index.html');
  const faq = data('ja/about/index.html').find((item) => item['@type'] === 'FAQPage');
  assert.ok(faq, 'ja/about/: its FAQPage');
  assert.equal(faq.inLanguage ?? 'ja', 'ja');
  const shown = pages.visible(/<main[\s\S]*<\/main>/.exec(about)[0]);
  const english = data('en/about/index.html').find((item) => item['@type'] === 'FAQPage');
  assert.equal(faq.mainEntity.length, english.mainEntity.length);
  for (const question of faq.mainEntity) {
    assert.ok(/[\u3040-\u30FF]/.test(question.name), question.name);
    assert.ok(shown.includes(question.acceptedAnswer.text), `the answer is word for word in the page: ${question.acceptedAnswer.text.slice(0, 40)}`);
    assert.ok(shown.includes(question.name), `the question is a title of the page: ${question.name}`);
  }
  // The card of the author is the one of the home page of the language
  const person = (file) => JSON.stringify(data(file).flatMap((item) => [item, item.author, ...(item['@graph'] || [])]).find((item) => item && item['@type'] === 'Person' && item.jobTitle));
  assert.ok(person('ja/index.html'), 'ja/index.html: the card of the author');
  assert.equal(person('ja/about/index.html'), person('ja/index.html'));
  assert.ok(person('ja/index.html').includes(TOPO.ja['meta.jobtitle']));
  // The home page: its language, its address, its description
  const home = read('ja/index.html');
  assert.ok(home.includes('<html lang="ja">') && home.includes('<link rel="canonical" href="https://topogenia.com/ja/">') && home.includes('<meta property="og:locale" content="ja_JP">'));
  assert.ok(!home.includes('{auteur}') && !about.includes('{auteur}') && !about.includes('{courriel}'));
});

test('the_english_home_page_is_the_french_one_with_the_texts_of_the_dictionary', () => {
  // What the two made home pages share with the French one: the same lines but those that carry a text, an address or a language
  const [fr, en, all] = ['index.html', 'en/index.html', 'ja/index.html'].map((file) => read(file).split('\n'));
  // The Japanese page has one line more: the one that says how it was translated
  const ja = all.filter((line) => !line.includes('class="foot-copy foot-translation"'));
  assert.equal(all.length, ja.length + 1);
  assert.equal(en.length, ja.length, 'the English and Japanese home pages have the same lines');
  const same = en.filter((line, index) => line === ja[index]).length;
  assert.ok(same > en.length * 0.3, `${same} lines of ${en.length} are the same in English and in Japanese`);
  assert.ok(Math.abs(fr.length - en.length) <= 3, 'the made home page follows the French one line for line');
  for (const [key, value] of Object.entries(TOPO.ja)) {
    if (typeof value !== 'string' || /[<{]/.test(value) || key.startsWith('meta.') || !new RegExp(`data-i18n="${key.replace(/\./g, '\\.')}"`).test(ja.join('\n'))) continue;
    assert.ok(ja.join('\n').includes(`data-i18n="${key}">${value.replace(/&/g, '&amp;')}<`) || ja.join('\n').includes(value.replace(/&/g, '&amp;')), `ja/index.html: the text of ${key}`);
  }
});

test('the_tools_and_the_scripts_decide_nothing_on_a_language_code', () => {
  for (const file of ['outils/pages-langue.cjs', 'outils/page-en.cjs', 'outils/versions.cjs', 'assets/site.js', 'assets/legal.js', 'assets/coupe.js', 'assets/versions.js']) {
    const code = read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(code, /[!=]==? '(fr|en|ja)'|'(fr|en|ja)' [!=]==?|case '(fr|en|ja)'/, `${file}: a condition on a language code`);
    assert.ok(!read(file).includes('\r'), `${file}: LF only`);
    assert.ok(!/[\u2014\u2015]/.test(read(file)), `${file}: no em dash`);
  }
  // The line that says how the site was translated: its texts in the table of the language, its address in the settings
  const texts = pages.siteTexts(site, 'ja');
  assert.ok(texts.traduction.phrase && texts.traduction.lien && texts.englishMark && texts.langLabel);
  const note = pages.translationNote(site, 'ja');
  assert.ok(note.includes(texts.traduction.phrase) && note.includes(`${json('outils/reglages-site.json').issues}">${texts.traduction.lien}</a>`));
  assert.equal(pages.translationNote(site, 'en'), '', 'a complete language has no such line');
  assert.equal(pages.translationNote(site, 'fr'), '');
});
