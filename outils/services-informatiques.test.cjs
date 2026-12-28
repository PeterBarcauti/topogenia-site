// services-informatiques.test.cjs
// Tests of the "For IT departments" pages (French and English), the 2027 / 4.0 Server mode line, sitemap.xml and the footers across the site. Run from the site root: node --test outils/*.test.cjs

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const site = path.resolve(__dirname, '..');
const { CSP } = require('./versions.cjs');

const read = (relative) => fs.readFileSync(path.join(site, ...relative.split('/')), 'utf8');
const footerOf = (html) => {
  const m = /<footer[\s\S]*?<\/footer>/.exec(html);
  assert.ok(m, 'footer absent');
  return m[0];
};
const sectionOf = (html, id) => {
  const m = new RegExp(`<section[^>]*aria-labelledby="${id}"[\\s\\S]*?</section>`).exec(html);
  assert.ok(m, `section ${id} absente`);
  return m[0];
};

test('the_two_it_pages_exist_with_lf_headers_and_strict_csp', () => {
  const pages = [
    ['services-informatiques/index.html', 'fr', 'https://topogenia.com/services-informatiques/'],
    ['en/it-departments/index.html', 'en', 'https://topogenia.com/en/it-departments/'],
    ['ja/it-departments/index.html', 'ja', 'https://topogenia.com/ja/it-departments/'],
  ];
  for (const [relative, lang, canonical] of pages) {
    const html = read(relative);
    assert.ok(!html.includes('\r'), `${relative}: LF only`);
    const lines = html.split('\n');
    assert.equal(lines[0], '<!doctype html>', relative);
    assert.equal(lines[1], `<!-- ${relative} -->`, relative);
    assert.match(lines[2], /^<!-- .+ -->$/, relative);
    assert.ok(html.includes(`<html lang="${lang}">`), relative);
    assert.ok(html.includes(`<meta http-equiv="Content-Security-Policy" content="${CSP}">`), relative);
    assert.ok(html.includes('<meta name="referrer" content="no-referrer">'), relative);
    assert.ok(html.includes(`<link rel="canonical" href="${canonical}">`), relative);
    assert.ok(html.includes('<link rel="alternate" hreflang="fr" href="https://topogenia.com/services-informatiques/">'), relative);
    assert.ok(html.includes('<link rel="alternate" hreflang="en" href="https://topogenia.com/en/it-departments/">'), relative);
    assert.ok(html.includes('<link rel="alternate" hreflang="ja" href="https://topogenia.com/ja/it-departments/">'), relative);
    assert.ok(html.includes('<link rel="alternate" hreflang="x-default" href="https://topogenia.com/en/it-departments/">'), relative);
    assert.doesNotMatch(html, /<(script|style|iframe|object|embed|form|base)\b/i, relative);
    assert.doesNotMatch(html, /\son[a-z]+=|\sstyle=|javascript:/i, relative);
    assert.doesNotMatch(html, /releases\/(?:download|tag)\//, `${relative}: no hardcoded release link`);
  }
});

test('the_two_it_pages_cover_plan_iv_h_and_promise_no_duration', () => {
  const fr = read('services-informatiques/index.html');
  for (const part of [
    'prévu en 2027, avec la version 4.0',
    "connect-src 'self'",
    'SharePoint',
    'Microsoft Graph',
    'SQLite',
    'Depuis la 3.4, l\'hôte lit ou écrit un chemin donné par une personne dans trois cas : la ligne de commande d\'échange, le réglage du fichier de données, et « Ouvrir le dossier » d\'un document. Ni la 3.5 ni la 3.6 n\'en ajoutent : le fichier partagé passe par le navigateur,',
    'Aucun nouveau chemin lu ou écrit par l\'hôte.',
    'jalons nommés',
    'visite guidée',
    'L\'application se suffit à elle-même',
    '.pmap',
    '.topogenia',
    '.pmaps',
    'n\'est pas publié en source',
    'séquestre',
    '%LOCALAPPDATA%\\Topogenia\\backups\\',
    'ne sont pas signés',
    'SHA-256',
    'CycloneDX',
    'ConfigureOnlineTextToSpeech',
    'SiteLinks',
  ]) {
    assert.ok(fr.includes(part), `fr: "${part}" absent`);
  }
  assert.ok(!fr.includes('pour l\'instant'), 'fr: must not imply future source publication');
  assert.ok(!fr.includes('garantit'), 'fr: must not promise guarantees');
  assert.ok(!fr.includes('sauvegarde en ligne SQLite'), 'fr: must not read as online/network backup');
  const frStart = sectionOf(fr, 'prise-en-main');
  assert.ok(!frStart.includes('30 minutes'), 'fr: no getting-started duration is promised');
  assert.ok(frStart.includes('Son seul état mémorisé (« déjà vue ») est une case du profil de la personne, gardée dans le fichier de données du poste : rien n\'est gardé dans le navigateur.'), 'fr: the guided tour state lives in the profile (PATCH /api/me), not in the browser');
  assert.ok(!fr.includes('préférence locale du navigateur'), 'fr: the guided tour state is not a browser preference');

  const en = read('en/it-departments/index.html');
  for (const part of [
    'planned for 2027, with version 4.0',
    "connect-src 'self'",
    'SharePoint',
    'Microsoft Graph',
    'SQLite',
    'Since 3.4, the host reads or writes a path given by a person in three cases: the exchange command line, the data file setting, and “Open the folder” of a document. Neither 3.5 nor 3.6 adds one: the shared file goes through the browser,',
    'No new path read or written by the host.',
    'named milestones',
    'guided tour',
    'The application is self-sufficient',
    '.pmap',
    '.topogenia',
    '.pmaps',
    'is not published as source code',
    'escrow',
    '%LOCALAPPDATA%\\Topogenia\\backups\\',
    'are not signed',
    'SHA-256',
    'CycloneDX',
    'ConfigureOnlineTextToSpeech',
    'SiteLinks',
  ]) {
    assert.ok(en.includes(part), `en: "${part}" absent`);
  }
  assert.ok(!en.includes('for now'), 'en: must not imply future source publication');
  assert.ok(!en.includes('guarantees'), 'en: must not promise guarantees');
  assert.ok(!en.includes('online SQLite backup'), 'en: must not read as online/network backup');
  const enStart = sectionOf(en, 'getting-started');
  assert.ok(!enStart.includes('30 minutes'), 'en: no getting-started duration is promised');
  assert.ok(enStart.includes('Its only stored state (“already seen”) is a flag in the person’s profile, kept in the data file on the workstation: nothing is stored in the browser.'), 'en: the guided tour state lives in the profile (PATCH /api/me), not in the browser');
  assert.ok(!en.includes('local browser preference'), 'en: the guided tour state is not a browser preference');
});

/** Every published page and text of the site: the tools and the blog (not published) left out. */
function publishedFiles(dir = site, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['outils', 'blog', 'node_modules', '.git'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) publishedFiles(full, out);
    else if (/\.(html|xml|txt|js)$/.test(entry.name)) out.push(full);
  }
  return out;
}

test('no_published_page_carries_a_to_be_confirmed_mark', () => {
  const files = publishedFiles();
  assert.ok(files.some((file) => file.endsWith(path.join('services-informatiques', 'index.html'))), 'the French IT page is scanned');
  assert.ok(files.some((file) => file.endsWith(path.join('it-departments', 'index.html'))), 'the English IT page is scanned');
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /[AÀ] confirmer/i, `${path.relative(site, file)}: « À confirmer »`);
    assert.doesNotMatch(text, /to be confirmed/i, `${path.relative(site, file)}: "To be confirmed"`);
  }
});

test('the_home_page_announces_server_mode_for_2027_version_4_0_year_only', () => {
  const fr = read('index.html');
  const en = read('en/index.html');
  const i18n = read('assets/i18n.js');
  assert.ok(fr.includes('Prévu en 2027, avec la version 4.0 : le mode Serveur'), 'fr home: 2027 / 4.0');
  assert.ok(!fr.includes('Bientôt : le mode Serveur'), 'fr home: old wording removed');
  assert.ok(en.includes('Planned for 2027, with version 4.0: Server mode'), 'en home: 2027 / 4.0');
  assert.ok(!en.includes('Coming soon: Server mode'), 'en home: old wording removed');
  assert.ok(i18n.includes('Planned for 2027, with version 4.0: Server mode'), 'i18n.js: 2027 / 4.0');
  assert.doesNotMatch(fr + en, /(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|T[1-4]|Q[1-4]|January|February|March|April|May|June|July|August|September|October|November|December)\s+2027/i, 'year only, no month or quarter');
});

test('the_sitemap_lists_both_it_pages_once', () => {
  const xml = read('sitemap.xml');
  assert.ok(!xml.includes('\r'), 'sitemap.xml: LF only');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.filter((u) => u === 'https://topogenia.com/services-informatiques/').length, 1);
  assert.equal(locs.filter((u) => u === 'https://topogenia.com/en/it-departments/').length, 1);
  assert.equal(locs.filter((u) => u === 'https://topogenia.com/ja/it-departments/').length, 1);
});

test('every_page_footer_links_to_the_it_page_in_its_language', () => {
  const checks = [
    ['index.html', 'href="services-informatiques/"'],
    ['en/index.html', 'href="it-departments/"'],
    ['versions/index.html', 'href="/services-informatiques/"'],
    ['en/versions/index.html', 'href="/en/it-departments/"'],
    ['confidentialite.html', 'href="services-informatiques/"'],
    ['confidentialite.html', 'href="en/it-departments/"'],
    ['confidentialite.html', 'href="ja/it-departments/"'],
    ['mentions-legales.html', 'href="ja/it-departments/"'],
    ['ja/index.html', 'href="it-departments/"'],
    ['ja/about/index.html', 'href="../it-departments/"'],
    ['ja/versions/index.html', 'href="/ja/it-departments/"'],
    ['ja/templates/index.html', 'href="/ja/it-departments/"'],
    ['mentions-legales.html', 'href="services-informatiques/"'],
    ['mentions-legales.html', 'href="en/it-departments/"'],
    ['logiciel-diagramme-couloirs-gratuit-hors-ligne/index.html', 'href="../services-informatiques/"'],
    ['en/free-swimlane-diagram-software-offline/index.html', 'href="../it-departments/"'],
    ['modeles/index.html', 'href="/services-informatiques/"'],
    ['en/templates/index.html', 'href="/en/it-departments/"'],
  ];
  for (const [relative, needle] of checks) {
    assert.ok(footerOf(read(relative)).includes(needle), `${relative}: footer must contain ${needle}`);
  }
  for (const [root, needle] of [['modeles', 'href="/services-informatiques/"'], ['en/templates', 'href="/en/it-departments/"']]) {
    const base = path.join(site, ...root.split('/'));
    for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const rel = `${root}/${entry.name}/index.html`;
      assert.ok(footerOf(read(rel)).includes(needle), `${rel}: footer must contain ${needle}`);
    }
  }
});

test('all_relative_links_on_both_it_pages_resolve_to_existing_files', () => {
  for (const relative of ['services-informatiques/index.html', 'en/it-departments/index.html', 'ja/it-departments/index.html']) {
    const html = read(relative);
    const dir = path.dirname(path.join(site, ...relative.split('/')));
    for (const [, raw] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      if (/^(?:https?:|mailto:|#)/.test(raw)) continue;
      const clean = raw.split('#')[0].split('?')[0];
      let target = clean.startsWith('/') ? path.join(site, clean.slice(1)) : path.resolve(dir, clean);
      if (clean === '' || clean.endsWith('/')) target = path.join(target, 'index.html');
      assert.ok(fs.existsSync(target), `${relative}: broken link "${raw}" -> ${target}`);
    }
  }
});

test('no_em_dash_in_it_pages', () => {
  for (const relative of [
    'services-informatiques/index.html',
    'en/it-departments/index.html',
    'ja/it-departments/index.html',
    'outils/services-informatiques.test.cjs',
  ]) {
    assert.ok(!read(relative).includes('\u2014'), `${relative}: no em dash (U+2014)`);
  }
});

test('no_machine_path_or_crlf_in_it_files', () => {
  assert.ok(!read('outils/services-informatiques.test.cjs').includes('\r'), 'test file: LF only');
  for (const relative of [
    'services-informatiques/index.html',
    'en/it-departments/index.html',
    'ja/it-departments/index.html',
    'index.html',
    'en/index.html',
    'assets/i18n.js',
    'confidentialite.html',
    'mentions-legales.html',
    'logiciel-diagramme-couloirs-gratuit-hors-ligne/index.html',
    'en/free-swimlane-diagram-software-offline/index.html',
    'versions/index.html',
    'en/versions/index.html',
    'outils/page-en.cjs',
    'outils/versions.cjs',
    'outils/galerie.cjs',
    'outils/blog.cjs',
    'sitemap.xml',
  ]) {
    const text = read(relative);
    assert.ok(!text.includes('\r'), `${relative}: LF only`);
    assert.doesNotMatch(text, /[A-Z]:\\|\\Users\\|\/Users\/|\/home\//, `${relative}: no machine path`);
  }
});
