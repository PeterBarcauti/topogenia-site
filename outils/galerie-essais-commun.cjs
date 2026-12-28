// galerie-essais-commun.cjs
// The test data shared by the tests of the gallery generator (galerie.test.cjs, galerie-langues.test.cjs): a fixture of models, of a site and of images in a temporary folder, the data of two domains, a partial language declared on some of them; no test here, so that node --test outils/*.test.cjs does not run it alone.

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const galerie = require('./galerie.cjs');

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const sha = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');

const DATA = {
  licence: null,
  domains: [
    { folder: 'alpha', slug: 'alpha-fr', names: { fr: 'Alpha FR', en: 'Alpha EN' },
      collection: { fr: { name: 'Collection Alpha', description: 'Description Alpha fr' }, en: { name: 'Alpha collection', description: 'Description Alpha en' } } },
    { folder: 'beta', slug: 'beta-fr', names: { fr: 'Bêta FR', en: 'Beta EN' },
      collection: { fr: { name: 'Collection Bêta', description: 'Description Bêta fr' }, en: { name: 'Beta collection', description: 'Description Beta en' } } },
  ],
};
const MODELS = { alpha: ['one', 'two'], beta: ['three'] };
const PREFIX = { fr: 'Modèle de la galerie : ', en: 'Gallery template: ' };

const model = (name, lang) => `${JSON.stringify({
  format: 'topogenia', version: '1.5',
  project: { name: `Process ${name} <b> & ${lang}`, code: 'ABC', language: lang, description: `${PREFIX[lang] ?? ''}description of ${name} <i> & "${lang}"` },
  map: { lanes: [{ id: 'l1', name: 'Lane é' }], steps: [{ id: 's1', lane: 'l1', label: 'Step </script>', type: 'start' }], flows: [] },
}, null, 2)}\n`;

/** The languages of the models of a domain: French and English, and each partial language that declares it ({ ja: ['alpha'] }). */
const langsOf = (folder, partial) => ['fr', 'en', ...Object.keys(partial).filter((lang) => partial[lang].includes(folder))];

/** A folder of models, a site (home page and sitemap) and a folder of images, in a temporary folder. */
function fixture({ images = true, partial = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'galerie-'));
  const modelsDir = path.join(dir, 'models');
  for (const [folder, names] of Object.entries(MODELS)) {
    fs.mkdirSync(path.join(modelsDir, folder), { recursive: true });
    for (const name of names) for (const lang of langsOf(folder, partial)) fs.writeFileSync(path.join(modelsDir, folder, `${name}.${lang}.pmap`), model(name, lang));
  }
  const site = path.join(dir, 'site');
  fs.mkdirSync(site);
  fs.writeFileSync(path.join(site, 'index.html'), '<script type="application/ld+json">{ "author": { "@type": "Person", "name": "camille" } }</script>\n');
  fs.writeFileSync(path.join(site, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>https://topogenia.com/</loc>\n    <lastmod>2026-11-18</lastmod>\n  </url>\n  <url>\n    <loc>https://topogenia.com/blog/</loc>\n    <lastmod>2026-11-10</lastmod>\n  </url>\n</urlset>\n');
  const imagesDir = path.join(dir, 'images');
  if (images) {
    for (const [folder, names] of Object.entries(MODELS)) {
      fs.mkdirSync(path.join(imagesDir, folder), { recursive: true });
      for (const name of names) {
        for (const lang of langsOf(folder, partial)) {
          fs.writeFileSync(path.join(imagesDir, folder, `${name}.${lang}.png`), PNG);
          // The SHA-256 of the model the image was taken from, written beside it by the series that takes the images.
          fs.writeFileSync(path.join(imagesDir, folder, `${name}.${lang}.png.source.sha256`), `${sha(model(name, lang))}\n`);
        }
      }
    }
  }
  return { dir, modelsDir, site, imagesDir };
}

/** Writes the files of `fichiers` into the fixture site, then builds the pages; `extra` may give other data and another table of languages. */
function everything(f = fixture(), extra = {}) {
  galerie.writeAll(f.site, galerie.buildFiles({ modelsDir: f.modelsDir, data: DATA, ...extra }));
  const pages = galerie.buildPages({ site: f.site, imagesDir: f.imagesDir, data: DATA, ...extra });
  return { f, pages };
}
const PAGE_DIRS = {
  fr: { alpha: 'modeles/alpha-fr/', beta: 'modeles/beta-fr/', index: 'modeles/' },
  en: { alpha: 'en/templates/alpha/', beta: 'en/templates/beta/', index: 'en/templates/' },
};
const unesc = (text) => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const esc = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The data with a partial language declared on some domains: its name and its collection (its models are written by the fixture). */
function declare(data, lang, folders) {
  const out = structuredClone(data);
  for (const d of out.domains.filter((domain) => folders.includes(domain.folder))) {
    d.names[lang] = `${d.names.en} ${lang}`;
    d.collection[lang] = { name: `${d.collection.en.name} ${lang}`, description: `Description ${d.folder} ${lang}` };
  }
  return out;
}
/** Japanese on the domain alpha only. */
const JA = declare(DATA, 'ja', ['alpha']);
/** The gallery with Japanese on alpha only: its files, then its pages, with the table of the tool. */
const partial = (extra = {}) => everything(fixture({ partial: { ja: ['alpha'] } }), { data: JA, ...extra });
/** A second partial language, its row given here on the model of the English one. */
const ZH_ROW = () => ({
  ...galerie.LANGS.en, locale: 'zh_CN', root: 'zh/templates/', other: 'en', home: '/zh/', legalHref: '/mentions-legales.html?lang=zh',
  versionsHref: '/zh/versions/', itHref: '/zh/it-departments/', aboutHref: '/zh/about/', versions: 'Versions zh', englishHome: 'Templates of every domain (en) zh',
});
const pagesOf = (pages) => Object.entries(pages).filter(([name]) => name.endsWith('index.html'));
const languageButtons = (html) => /<div class="lang"[\s\S]*?<\/div>/.exec(html)[0];
const mainOf = (html) => /<main[\s\S]*?<\/main>/.exec(html)[0];

module.exports = { PNG, sha, DATA, MODELS, PREFIX, model, fixture, everything, PAGE_DIRS, unesc, esc, declare, JA, partial, ZH_ROW, pagesOf, languageButtons, mainOf };
