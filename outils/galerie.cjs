// galerie.cjs
// Builds the template gallery of the site, in French and in English on every domain and in each partial language on the domains that declare it (decision 146): the .pmap files, the collection .pmaps of each domain, sha256.txt, then the index page and one page per domain, and the pages in sitemap.xml. No library. Usage, from the site root: node outils/galerie.cjs fichiers <folder of the models> ; node outils/galerie.cjs pages <folder of the images> (images/<domain folder>/<model>.<language>.png). The folders are arguments: no path of the machine is written.

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { CSP, ORIGIN } = require('./versions.cjs');
const { translationNote } = require('./pages-langue.cjs');

const PREFIX = { fr: 'Modèle de la galerie : ', en: 'Gallery template: ', ja: 'ギャラリーのテンプレート：' };
const COLLECTION = { format: 'topogenia-collection', version: '1.0' };
const PROCESSES_MAX = 50;
const NAME_MAX = 200;
const PNG_SIGNATURE = Buffer.from('89504e470d0a1a0a', 'hex');

const sha256 = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');
const esc = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** The text with its first letter in capital: the prefix removed, a description starts a sentence. */
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const attr = (value) => esc(value).replace(/"/g, '&quot;');

/** What each language says, and where its pages live: a language of more is a row. A row with `englishHome` (the link of its home to the English one) is a partial language, declared by domain; the others are on every domain. */
const LANGS = {
  fr: {
    locale: 'fr_FR', root: 'modeles/', other: 'en', langLabel: 'Langue / Language', home: '/', back: 'Retour au site',
    legal: 'Mentions légales', legalHref: '/mentions-legales.html', versionsHref: '/versions/', versions: 'Versions',
    it: 'Pour les services informatiques', itHref: '/services-informatiques/',
    about: 'À propos', aboutHref: '/a-propos/',
    head: 'Modèles de processus · Topogenia', title: 'Modèles de processus',
    description: 'Des processus prêts à ouvrir dans Topogenia, classés par domaine, à adapter à votre organisation.',
    lead: 'Des cartes en couloirs prêtes à ouvrir dans Topogenia, classées par domaine. Une base standard pour ne pas partir d\'une page blanche.',
    domains: 'Les domaines', all: 'Tous les modèles', collectionH: 'La collection du domaine', modelsH: 'Les modèles',
    collectionNote: 'Tous les modèles du domaine en un seul fichier. S\'ouvre dans Topogenia 3.4 et suivantes, par Fichier > Ouvrir un fichier…',
    collectionLink: 'Télécharger la collection (.pmaps)', modelLink: 'Télécharger le modèle (.pmap)',
    modelNote: 'S\'ouvre dans Topogenia 3.3 et suivantes, par Fichier > Ouvrir un fichier…',
    textSummary: 'Texte du modèle, à copier', copy: 'Copier', done: 'Copié', failed: 'Copie impossible',
    hashes: 'Empreintes des modèles et de la collection (sha256.txt)',
    hashLimit: 'Publiée sur ce même site, l\'empreinte détecte un fichier abîmé en route, pas un site compromis, et ne dit pas qui a écrit le fichier.',
    licence: (name) => `Les fichiers .pmap et .pmaps et les images PNG de cette galerie sont publiés sous licence ${name}. Le © du pied de page ne concerne que le site, pas ces fichiers.`,
    siteRights: 'Site ©', sha: 'Empreinte SHA-256 : ', size: (n) => `${(n / 1024).toFixed(1).replace('.', ',')} Ko`,
    count: (n) => `${n} modèle${n > 1 ? 's' : ''}`,
  },
  en: {
    locale: 'en_US', root: 'en/templates/', other: 'fr', langLabel: 'Language / Langue', home: '/en/', back: 'Back to the site',
    legal: 'Legal notice', legalHref: '/mentions-legales.html?lang=en', versionsHref: '/en/versions/', versions: 'Versions',
    it: 'For IT departments', itHref: '/en/it-departments/',
    about: 'About', aboutHref: '/en/about/',
    head: 'Process templates · Topogenia', title: 'Process templates',
    description: 'Processes ready to open in Topogenia, by domain, to adapt to your organisation.',
    lead: 'Swimlane maps ready to open in Topogenia, sorted by domain. A standard base, so you never start from a blank page.',
    domains: 'Domains', all: 'All templates', collectionH: 'The domain collection', modelsH: 'The templates',
    collectionNote: 'All the templates of the domain in one file. Opens in Topogenia 3.4 and later, with File > Open a file…',
    collectionLink: 'Download the collection (.pmaps)', modelLink: 'Download the template (.pmap)',
    modelNote: 'Opens in Topogenia 3.3 and later, with File > Open a file…',
    textSummary: 'Text of the template, to copy', copy: 'Copy', done: 'Copied', failed: 'Copy failed',
    hashes: 'Hashes of the templates and of the collection (sha256.txt)',
    hashLimit: 'Published on this same website, the hash detects a file damaged on the way, not a compromised website, and does not say who wrote the file.',
    licence: (name) => `The .pmap and .pmaps files and the PNG images of this gallery are released under the ${name} licence. The © in the footer applies to the website only, not to these files.`,
    siteRights: 'Website ©', sha: 'SHA-256 hash: ', size: (n) => `${(n / 1024).toFixed(1)} KB`,
    count: (n) => `${n} template${n > 1 ? 's' : ''}`,
  },
  ja: {
    locale: 'ja_JP', root: 'ja/templates/', other: 'en', langLabel: '言語 / Language', home: '/ja/', back: 'Web サイトに戻る',
    legal: '法的情報', legalHref: '/mentions-legales.html?lang=ja', versionsHref: '/ja/versions/', versions: 'バージョン',
    it: 'IT 部門の方へ', itHref: '/ja/it-departments/',
    about: 'Topogenia について', aboutHref: '/ja/about/',
    head: 'プロセステンプレート · Topogenia', title: 'プロセステンプレート',
    description: 'Topogenia ですぐに開ける、分野別の業務プロセスです。自組織に合わせて調整してください。',
    lead: 'Topogenia ですぐに開けるレーン形式のマップを、分野別にまとめています。白紙から始めずに済む、標準的なたたき台です。',
    domains: '分野', all: 'テンプレート一覧', collectionH: 'この分野のコレクション', modelsH: 'テンプレート',
    englishHome: '全分野のテンプレート（英語）',
    collectionNote: 'この分野のすべてのテンプレートを一つのファイルにまとめたものです。Topogenia 3.4 以降で、「ファイル」メニューの「ファイルを開く…」から開けます。',
    collectionLink: 'コレクションをダウンロード（.pmaps）', modelLink: 'テンプレートをダウンロード（.pmap）',
    modelNote: 'Topogenia 3.3 以降で、「ファイル」メニューの「ファイルを開く…」から開けます。',
    textSummary: 'テンプレートのテキスト（コピー用）', copy: 'コピー', done: 'コピーしました', failed: 'コピーできませんでした',
    hashes: 'テンプレートとコレクションのハッシュ値（sha256.txt）',
    hashLimit: 'ハッシュ値はファイルと同じこの Web サイトで公開しているため、転送中に破損したファイルは検出できますが、改ざんされた Web サイトは検出できません。また、ファイルの作成者を示すものでもありません。',
    licence: (name) => `このギャラリーの .pmap ファイルと .pmaps ファイル、および PNG 画像は、${name} ライセンスで公開しています。ページ下部の著作権表示は Web サイトにのみ適用され、これらのファイルには適用されません。`,
    siteRights: 'Web サイト ©', sha: 'SHA-256 ハッシュ値：', size: (n) => `${(n / 1024).toFixed(1)} KB`,
    count: (n) => `テンプレート ${n} 件`,
  },
};
/** The language of the x-default of every page, and of the home a partial language links to: it is on every domain. */
const X_DEFAULT = 'en';

// The same mark as the other pages of the site (versions.cjs).
const BRAND = '<svg class="brand-mark" viewBox="0 0 24 24" aria-hidden="true"><rect x=".5" y=".5" width="23" height="23" rx="6.5" fill="#5B5BD6"/><rect x=".5" y=".5" width="23" height="11.5" rx="6.5" fill="#4343B8" opacity=".35"/><path d="M6 8h4.5a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2H18" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="6" cy="8" r="1.8" fill="#fff"/><circle cx="18" cy="16" r="1.8" fill="#fff"/></svg>';

// ---------- where things live ----------

/** The folder of the page of a domain, relative to the site root, with its final slash. */
const domainDir = (langs, lang, domain) => `${langs[lang].root}${lang === 'fr' ? domain.slug : domain.folder}/`;

const baseName = (name, lang) => `${name}.${lang}`;

const isPartial = (langs, lang) => typeof langs[lang].englishHome === 'string';

/** The languages served, in the order of the table, and the domains of each: a partial language only where a domain declares it, and nowhere when none does. `has(lang, null)`: the language is served. */
function servedOf(data, langs) {
  const on = (lang, domain) => !isPartial(langs, lang) || Boolean(domain.names && domain.names[lang] !== undefined);
  const served = Object.keys(langs).filter((lang) => data.domains.some((domain) => on(lang, domain)));
  return { langs, served, has: (lang, domain) => served.includes(lang) && (domain === null || on(lang, domain)) };
}

// ---------- the data ----------

/** Checks the domains file against the table of the languages; an error says what is wrong and where. */
function checkData(data, langs = LANGS) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.domains) || data.domains.length === 0) throw new Error('galerie-domaines.json : domains attendu');
  const seen = new Set();
  for (const d of data.domains) {
    for (const key of ['folder', 'slug']) {
      if (typeof d[key] !== 'string' || !/^[a-z]+(?:-[a-z]+)*$/.test(d[key])) throw new Error(`domaine ${d.folder} : ${key} attendu en minuscules et tirets`);
      if (seen.has(`${key}:${d[key]}`)) throw new Error(`domaine ${d[key]} en double`);
      seen.add(`${key}:${d[key]}`);
    }
    const declared = new Set([...Object.keys(d.names || {}), ...Object.keys(d.collection || {})]);
    const unknown = [...declared].find((lang) => !Object.hasOwn(langs, lang));
    if (unknown !== undefined) throw new Error(`domaine ${d.folder} : langue « ${unknown} » sans sa ligne dans la table des langues (LANGS)`);
    for (const lang of Object.keys(langs)) {
      const where = `domaine ${d.folder}, ${lang}`;
      if (isPartial(langs, lang) && !declared.has(lang)) continue;
      if (isPartial(langs, lang) && ((d.names || {})[lang] === undefined || (d.collection || {})[lang] === undefined)) throw new Error(`${where} : names.${lang}, collection.${lang} et les modèles .${lang}.pmap vont ensemble`);
      if (!d.names || typeof d.names[lang] !== 'string' || d.names[lang].trim() === '') throw new Error(`${where} : names vide`);
      const c = d.collection && d.collection[lang];
      if (!c || typeof c.name !== 'string' || c.name.trim() === '') throw new Error(`${where} : collection.name vide`);
      if (c.name.length > NAME_MAX || /<[a-zA-Z!/?]/.test(c.name)) throw new Error(`${where} : collection.name de ${NAME_MAX} caractères au plus, sans balise`);
      if (typeof c.description !== 'string' || c.description.length > 4000) throw new Error(`${where} : collection.description attendue (4 000 caractères au plus)`);
    }
  }
  const licence = data.licence;
  // One setting fills the licence line of every page, in both languages: the name of the licence ("CC0 1.0"), or null until the release
  if (licence !== null && !(typeof licence === 'string' && licence.trim() !== '' && licence.length <= 40 && !/<[a-zA-Z!/?]/.test(licence))) {
    throw new Error('licence : null, ou le nom de la licence (40 caractères au plus, sans balise)');
  }
}

/** The models of a domain in a language, in the order of their file names: { name, file, bytes, text, project }. */
function readModels(dir, folder, lang, where) {
  if (!fs.existsSync(dir)) throw new Error(`${where} : dossier ${folder} absent`);
  const suffix = `.${lang}.pmap`;
  const files = fs.readdirSync(dir).filter((name) => name.endsWith(suffix)).sort();
  return files.map((file) => {
    const bytes = fs.readFileSync(path.join(dir, file));
    const text = bytes.toString('utf8');
    if (text.includes('\r')) throw new Error(`${folder}/${file} : fins de ligne CRLF, LF attendu`);
    const project = JSON.parse(text).project;
    if (!project || typeof project.name !== 'string') throw new Error(`${folder}/${file} : project.name attendu`);
    return { name: file.slice(0, -suffix.length), file, bytes, text, project };
  });
}

function sha256Lines(files) {
  return `${Object.keys(files).sort().map((name) => `${sha256(files[name])}  ${name}`).join('\n')}\n`;
}

// ---------- the files ----------

function collectionOf(domain, lang, models) {
  const c = domain.collection[lang];
  const processes = models.map((m) => JSON.parse(m.text));
  return `${JSON.stringify({ ...COLLECTION, name: c.name, description: c.description, processes }, null, 2)}\n`;
}

/** The models of a domain go by language as the data says: the French ones, the same names in each language of the domain, none in a language it does not declare, none of a language without its row. */
function checkModels(dir, domain, byLang, g) {
  const names = (lang) => byLang[lang].map((m) => m.name).join(',');
  if (byLang.fr.length === 0) throw new Error(`domaine ${domain.folder} : aucun modèle`);
  for (const lang of Object.keys(byLang).filter((code) => code !== 'fr')) {
    if (g.has(lang, domain) && names(lang) !== names('fr')) throw new Error(`domaine ${domain.folder} : les modèles ${lang} (${names(lang)}) ne sont pas les modèles français (${names('fr')}), nom pour nom`);
    if (!g.has(lang, domain) && byLang[lang].length > 0) throw new Error(`domaine ${domain.folder} : modèles .${lang}.pmap (${names(lang)}) sans names.${lang} ni collection.${lang}`);
  }
  const stray = fs.readdirSync(dir).map((name) => /\.([a-z]{2,3})\.pmap$/.exec(name)).find((m) => m && !Object.hasOwn(g.langs, m[1]));
  if (stray) throw new Error(`domaine ${domain.folder} : modèles .${stray[1]}.pmap sans la ligne « ${stray[1]} » dans la table des langues (LANGS)`);
  if (byLang.fr.length > PROCESSES_MAX) throw new Error(`domaine ${domain.folder} : plus de ${PROCESSES_MAX} modèles`);
}

/** Every file to serve, as { path relative to the site: content }; nothing is written here. */
function buildFiles({ modelsDir, data, langs = LANGS }) {
  checkData(data, langs);
  const g = servedOf(data, langs);
  const out = {};
  for (const domain of data.domains) {
    const byLang = {};
    for (const lang of Object.keys(langs)) byLang[lang] = readModels(path.join(modelsDir, domain.folder), domain.folder, lang, 'modèles');
    checkModels(path.join(modelsDir, domain.folder), domain, byLang, g);
    for (const lang of g.served.filter((code) => g.has(code, domain))) {
      const dir = domainDir(langs, lang, domain);
      const served = {};
      for (const m of byLang[lang]) served[m.file] = m.bytes;
      served[`${domain.folder}.${lang}.pmaps`] = collectionOf(domain, lang, byLang[lang]);
      for (const [name, content] of Object.entries(served)) out[`${dir}${name}`] = content;
      out[`${dir}sha256.txt`] = sha256Lines(Object.fromEntries(Object.entries(served).map(([n, c]) => [n, Buffer.from(c)])));
    }
  }
  return out;
}

/** Removes from the served folders of the domains the .pmap, .pmaps and sha256.txt that the models no longer give (a renamed or dropped model). */
function removeStale(site, files, data, langs = LANGS) {
  for (const domain of data.domains) {
    for (const lang of Object.keys(langs)) {
      const rel = domainDir(langs, lang, domain);
      const dir = path.join(site, ...rel.split('/'));
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir)) {
        if (/\.(pmap|pmaps)$/.test(name) || name === 'sha256.txt') {
          if (!(`${rel}${name}` in files)) fs.rmSync(path.join(dir, name));
        }
      }
    }
  }
}

function writeAll(site, files) {
  for (const [relative, content] of Object.entries(files)) {
    const file = path.join(site, ...relative.split('/'));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
}

// ---------- the pages ----------

/** The files of a domain as the site serves them now, read back for the pages: models, collection, hashes. */
function readServed(site, domain, lang, langs) {
  const rel = domainDir(langs, lang, domain);
  const dir = path.join(site, ...rel.split('/'));
  const models = readModels(dir, rel, lang, 'fichiers servis (lancer d\'abord « fichiers »)');
  const collectionFile = `${domain.folder}.${lang}.pmaps`;
  if (models.length === 0 || !fs.existsSync(path.join(dir, collectionFile))) throw new Error(`${rel} : fichiers absents, lancer d'abord « fichiers »`);
  const served = Object.fromEntries(models.map((m) => [m.file, m.bytes]));
  served[collectionFile] = fs.readFileSync(path.join(dir, collectionFile));
  const sums = path.join(dir, 'sha256.txt');
  if (!fs.existsSync(sums) || fs.readFileSync(sums, 'utf8') !== sha256Lines(served)) throw new Error(`${rel}sha256.txt périmé, relancer « fichiers »`);
  return { models, collection: { file: collectionFile, bytes: served[collectionFile], sha: sha256(served[collectionFile]) } };
}

function holderOf(site) {
  const html = fs.readFileSync(path.join(site, 'index.html'), 'utf8');
  // The author is named in place, or points by its @id to the Person card of another JSON-LD block of the page
  const nodes = [];
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    const data = JSON.parse(m[1]);
    nodes.push(...[].concat(data['@graph'] || data));
  }
  for (const node of nodes) {
    const author = node && node.author;
    if (!author) continue;
    if (author.name) return author.name;
    const person = author['@id'] && nodes.find((n) => n && n['@id'] === author['@id'] && n.name);
    if (person) return person.name;
  }
  throw new Error('index.html : auteur (JSON-LD « author ») introuvable');
}

/** The address of a page from the site root: the page of a domain in a language, or the home of the language (domain null). */
function address(langs, lang, domain) {
  return domain ? `/${domainDir(langs, lang, domain)}` : `/${langs[lang].root}`;
}

function head(g, lang, domain, title, description) {
  const t = g.langs[lang];
  const url = ORIGIN + address(g.langs, lang, domain);
  // One alternate per language where this very page exists, never towards a missing page
  const alternates = g.served.filter((code) => g.has(code, domain)).map((code) => `  <link rel="alternate" hreflang="${code}" href="${ORIGIN}${address(g.langs, code, domain)}">`);
  return `<!doctype html>
<!-- ${address(g.langs, lang, domain).slice(1)}index.html -->
<!-- Page fabriquée par outils/galerie.cjs à partir des modèles : ne pas la modifier à la main -->
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="${CSP}">
  <meta name="referrer" content="no-referrer">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${attr(description)}">
  <meta name="theme-color" content="#5B5BD6">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${attr(title)}">
  <meta property="og:description" content="${attr(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${ORIGIN}/og-image.png">
  <meta property="og:locale" content="${t.locale}">
  <link rel="canonical" href="${url}">
${alternates.join('\n')}
  <link rel="alternate" hreflang="x-default" href="${ORIGIN}${address(g.langs, X_DEFAULT, domain)}">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="/assets/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/assets/site.css">
  <link rel="stylesheet" href="/assets/galerie.css">
  <script src="/assets/galerie.js" defer></script>
</head>`;
}

function header(g, lang, domain) {
  const t = g.langs[lang];
  const current = (l) => (l === lang ? ' aria-current="page"' : '');
  // One button per language served: the twin of the page, or the home of the language where the domain does not have it
  const buttons = g.served.map((l) => `        <a href="${address(g.langs, l, g.has(l, domain) ? domain : null)}" hreflang="${l}"${current(l)}>${l.toUpperCase()}</a>`);
  return `  <header class="nav">
    <a class="brand" href="${t.home}" aria-label="Topogenia">
      ${BRAND}
      <span>Topogenia</span>
    </a>
    <div class="nav-end">
      <div class="lang" role="group" aria-label="${t.langLabel}">
${buttons.join('\n')}
      </div>
      <a class="btn btn-ghost btn-small" href="${t.home}">${t.back}</a>
    </div>
  </header>`;
}

function shell(g, lang, domain, title, description, body, holder) {
  const t = g.langs[lang];
  return `${head(g, lang, domain, title, description)}
<body class="legal-page galerie-page">
${header(g, lang, domain)}

  <main id="main" class="legal">
    <article>
${body}
    </article>
  </main>

  <footer class="footer legal-foot">
    <p class="foot-copy">${t.siteRights} 2026 ${esc(holder)} · <a href="${t.aboutHref}">${t.about}</a> · <a href="${t.legalHref}">${t.legal}</a> · <a href="${t.versionsHref}">${t.versions}</a> · <a href="${t.itHref}">${t.it}</a></p>${(g.notes || {})[lang] || ''}
  </footer>
</body>
</html>
`;
}

function licenceLine(t, licence) {
  return licence === null
    ? '      <!-- licence : à remplir (outils/galerie-domaines.json, "licence") -->'
    : `      <p class="galerie-licence">${esc(t.licence(licence))}</p>`;
}

function guideHtml(lang, guide) {
  const items = (guide && guide[lang]) || [];
  if (items.length === 0) return '';
  const sections = items.map((item) => `      <section class="galerie-guide">
        <h2>${esc(item.title)}</h2>
${item.paragraphs.map((p) => `        <p>${esc(p)}</p>`).join('\n')}
      </section>`);
  return `${sections.join('\n')}\n`;
}

/** The home of a language: its domains only; a partial language links to the English home, where every domain is. */
function indexPage(g, lang, data, served, guide, holder) {
  const t = g.langs[lang];
  const items = data.domains.filter((domain) => g.has(lang, domain)).map((domain) => {
    const models = served[domain.folder][lang].models;
    return `          <li>
            <a href="${address(g.langs, lang, domain)}">${esc(domain.names[lang])}</a>
            <span class="galerie-count">${t.count(models.length)}</span>
            <span class="galerie-names">${models.map((m) => esc(m.project.name)).join(' · ')}</span>
          </li>`;
  });
  const english = isPartial(g.langs, lang) ? `\n        <p><a href="${address(g.langs, X_DEFAULT, null)}" hreflang="${X_DEFAULT}">${esc(t.englishHome)}</a></p>` : '';
  const body = `      <p class="kicker">Topogenia</p>
      <h1>${esc(t.title)}</h1>
      <p class="lead">${esc(t.lead)}</p>
${licenceLine(t, data.licence)}
${guideHtml(lang, guide)}      <section>
        <h2>${esc(t.domains)}</h2>
        <ul class="galerie-domains">
${items.join('\n')}
        </ul>${english}
      </section>`;
  return shell(g, lang, null, t.head, t.description, body, holder);
}

function modelHtml(g, lang, domain, model, images) {
  const t = g.langs[lang];
  const base = baseName(model.name, lang);
  const dir = address(g.langs, lang, domain);
  const id = `texte-${model.name}-${lang}`;
  const prefix = PREFIX[lang] ?? '';
  const description = model.project.description || '';
  return `      <section class="galerie-model" aria-labelledby="titre-${model.name}-${lang}">
        <h3 id="titre-${model.name}-${lang}">${esc(model.project.name)}</h3>
${images.has(`${dir.slice(1)}${base}.png`) ? `        <figure class="galerie-figure">
          <img src="${dir}${base}.png" alt="${attr(model.project.name)}" loading="lazy" decoding="async">
        </figure>
` : ''}        <p>${esc(capitalize(description.startsWith(prefix) ? description.slice(prefix.length) : description))}</p>
        <p><a href="${dir}${base}.pmap" download>${t.modelLink}</a> · ${t.size(model.bytes.length)}<br>
        <span class="galerie-sha">${t.sha}<code>${sha256(model.bytes)}</code></span></p>
        <p class="galerie-note">${esc(t.modelNote)}</p>
        <details class="galerie-details">
          <summary>${t.textSummary}</summary>
          <button type="button" class="galerie-copy" data-copy="${id}" data-done="${t.done}" data-failed="${t.failed}">${t.copy}</button>
          <pre id="${id}" class="galerie-text" tabindex="0"><code>${esc(model.text)}</code></pre>
        </details>
      </section>`;
}

function domainPage(g, lang, data, domain, served, holder, images) {
  const t = g.langs[lang];
  const { models, collection } = served;
  const c = domain.collection[lang];
  const dir = address(g.langs, lang, domain);
  const body = `      <p class="galerie-back"><a href="${address(g.langs, lang, null)}">${t.all}</a></p>
      <h1>${esc(domain.names[lang])}</h1>
      <p class="lead">${esc(c.description)}</p>
${licenceLine(t, data.licence)}
      <section aria-labelledby="collection">
        <h2 id="collection">${t.collectionH}</h2>
        <p><a href="${dir}${collection.file}" download>${t.collectionLink}</a> · ${t.size(collection.bytes.length)} · ${t.count(models.length)}<br>
        <span class="galerie-sha">${t.sha}<code>${collection.sha}</code></span></p>
        <p class="galerie-note">${esc(t.collectionNote)}</p>
        <p><a href="${dir}sha256.txt">${t.hashes}</a></p>
        <p class="galerie-note">${esc(t.hashLimit)}</p>
      </section>

      <h2 class="galerie-models-title">${t.modelsH}</h2>
${models.map((m) => modelHtml(g, lang, domain, m, images)).join('\n\n')}`;
  return shell(g, lang, domain, `${domain.names[lang]} · ${t.title} · Topogenia`, c.description, body, holder);
}

// ---------- the images ----------

/** The images of the models served, as { path in the site: bytes }; one missing or not a PNG stops everything, all named. */
function readImages(imagesDir, data, served, skipMissing, langs) {
  const out = {};
  const problems = [];
  for (const domain of data.domains) {
    for (const [lang, { models }] of Object.entries(served[domain.folder])) {
      for (const m of models) {
        const name = `${baseName(m.name, lang)}.png`;
        const file = path.join(imagesDir, domain.folder, name);
        if (!fs.existsSync(file)) { if (!skipMissing) problems.push(`${domain.folder}/${name} absente`); continue; }
        const bytes = fs.readFileSync(file);
        if (!bytes.subarray(0, 8).equals(PNG_SIGNATURE)) { problems.push(`${domain.folder}/${name} n'est pas un PNG`); continue; }
        // The image shows the model served, not an older state of it: the series that takes it writes beside it the SHA-256 of the model it opened (contre-visite 68, CV-P2-01).
        const source = `${file}.source.sha256`;
        if (!fs.existsSync(source)) { problems.push(`${domain.folder}/${name} sans l'empreinte du modèle photographié`); continue; }
        if (fs.readFileSync(source, 'utf8').trim() !== sha256(m.bytes)) { problems.push(`${domain.folder}/${name} prise d'un autre état de son modèle`); continue; }
        out[`${domainDir(langs, lang, domain)}${name}`] = bytes;
      }
    }
  }
  if (problems.length > 0) throw new Error(`images : ${problems.join(', ')}`);
  return out;
}

/** The images that `pages --sans-image` shows missing: each model served, in each language of its domain, without its image among the files built. */
function missingImages(site, data, files, langs = LANGS) {
  const g = servedOf(data, langs);
  return data.domains.flatMap((d) => g.served.filter((lang) => g.has(lang, d)).flatMap((lang) => {
    const rel = domainDir(langs, lang, d);
    return fs.readdirSync(path.join(site, ...rel.split('/'))).filter((n) => n.endsWith(`.${lang}.pmap`)).map((n) => `${rel}${n.slice(0, -5)}.png`);
  })).filter((name) => !(name in files));
}

// ---------- the sitemap and the whole ----------

/** The sitemap with the pages of the gallery; every other entry is kept as it was. */
function sitemap(xml, urls, langs) {
  const text = xml.replace(/\r\n/g, '\n');
  const ours = (entry) => Object.keys(langs).some((lang) => entry.includes(`<loc>${ORIGIN}/${langs[lang].root}`));
  const kept = [...text.matchAll(/ {2}<url>\n[\s\S]*?<\/url>\n/g)].map((m) => m[0]).filter((entry) => !ours(entry));
  const added = urls.map((url) => `  <url>\n    <loc>${ORIGIN}${url}</loc>\n  </url>\n`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${kept.join('')}${added.join('')}</urlset>\n`;
}

/** Every file of the pages (pages, images, sitemap.xml), as { path relative to the site: content }; nothing is written here. */
/** skipMissingImages: a model without image is shown without figure (the others are still checked); for a build before the images are taken. */
/** guide: the guide file read, or undefined without it; when it is there, each language served has its entry. */
function buildPages({ site, imagesDir, data, guide, skipMissingImages = false, langs = LANGS }) {
  checkData(data, langs);
  const g = servedOf(data, langs);
  // A partial language says at the foot of its pages how it was translated, when the site has that line for it
  g.notes = Object.fromEntries(g.served.map((lang) => [lang, isPartial(langs, lang) ? translationNote(site, lang) : '']));
  const noEntry = guide ? g.served.filter((lang) => !Array.isArray(guide[lang]) || guide[lang].length === 0) : [];
  if (noEntry.length > 0) throw new Error(`galerie-mode-d-emploi.json : entrée « ${noEntry.join(' », « ')} » absente, chaque langue servie a la sienne`);
  const served = {};
  for (const domain of data.domains) {
    served[domain.folder] = {};
    for (const lang of g.served.filter((code) => g.has(code, domain))) served[domain.folder][lang] = readServed(site, domain, lang, langs);
  }
  const images = readImages(imagesDir, data, served, skipMissingImages, langs);
  const have = new Set(Object.keys(images));
  const holder = holderOf(site);
  const out = { ...images };
  const urls = [];
  for (const lang of g.served) {
    out[`${langs[lang].root}index.html`] = indexPage(g, lang, data, served, guide, holder);
    urls.push(address(langs, lang, null));
  }
  for (const lang of g.served) {
    for (const domain of data.domains.filter((d) => g.has(lang, d))) {
      out[`${domainDir(langs, lang, domain)}index.html`] = domainPage(g, lang, data, domain, served[domain.folder][lang], holder, have);
      urls.push(address(langs, lang, domain));
    }
  }
  out['sitemap.xml'] = sitemap(fs.readFileSync(path.join(site, 'sitemap.xml'), 'utf8'), urls, langs);
  return out;
}

function main(argv) {
  const site = path.resolve(__dirname, '..');
  const skip = argv.includes('--sans-image');
  const [command, folder, ...rest] = argv.filter((arg) => arg !== '--sans-image');
  if (!['fichiers', 'pages'].includes(command) || !folder || rest.length > 0 || (skip && command !== 'pages')) throw new Error('usage : node outils/galerie.cjs fichiers <dossier des modèles> | pages <dossier des images> [--sans-image]');
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'galerie-domaines.json'), 'utf8'));
  if (command === 'fichiers') {
    const files = buildFiles({ modelsDir: path.resolve(folder), data });
    removeStale(site, files, data);
    writeAll(site, files);
    const count = (suffix) => Object.keys(files).filter((name) => name.endsWith(suffix)).length;
    console.log(`${count('.pmap')} .pmap, ${count('.pmaps')} .pmaps, ${count('sha256.txt')} sha256.txt écrits`);
    return;
  }
  const guideFile = path.join(__dirname, 'galerie-mode-d-emploi.json');
  const guide = fs.existsSync(guideFile) ? JSON.parse(fs.readFileSync(guideFile, 'utf8')) : undefined;
  const files = buildPages({ site, imagesDir: path.resolve(folder), data, guide, skipMissingImages: skip });
  writeAll(site, files);
  if (skip) {
    const missing = missingImages(site, data, files);
    if (missing.length > 0) console.log(`ATTENTION : ${missing.length} image(s) absente(s), modèles montrés sans image : ${missing.join(', ')}`);
  }
  console.log(`${Object.keys(files).filter((name) => name.endsWith('index.html')).length} pages, ${Object.keys(files).filter((name) => name.endsWith('.png')).length} images, sitemap.xml écrits`);
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(`ERREUR : ${error.message}`);
    process.exit(1);
  }
}

module.exports = { buildFiles, buildPages, writeAll, checkData, missingImages, LANGS };
