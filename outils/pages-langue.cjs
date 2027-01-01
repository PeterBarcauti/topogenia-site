// pages-langue.cjs
// The pages of a language made from their source, never written by hand (decision 150): the home page of each language from index.html and its block of assets/i18n.js; for a partial language, each page it declares from its English twin and its table of texts (outils/textes/<language>/<page>.json, one pair English, language per block), its block of confidentialite.html from the English block, and its entries of sitemap.xml. Everything is computed before anything is written: a fault writes nothing. Used by outils/page-en.cjs; no library.

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ORIGIN = 'https://topogenia.com';

/**
 * The languages of the site, in the order of their buttons. `dir`: the folder of the language. A row with `pages` is a
 * partial language: it has its home page, the pages it declares here (made from their English twin) and those made by
 * the other tools (`elsewhere`), each at the English address under its folder. A language is served when its home page
 * exists; the home page of a row is made when assets/i18n.js has its block. `spaceless`: a writing without spaces between
 * its words, whose home page drops the space the source page puts between two texts side by side.
 */
/** The French names of the pages, where they differ from the English ones. */
const FRENCH = {
  'about/': 'a-propos/', 'it-departments/': 'services-informatiques/', 'templates/': 'modeles/',
  'free-swimlane-diagram-software-offline/': 'logiciel-diagramme-couloirs-gratuit-hors-ligne/',
};
const LANGS = {
  // The French pages are written by hand (no block of assets/i18n.js), under their own names
  fr: { dir: '', locale: 'fr_FR', written: true, names: FRENCH },
  en: { dir: 'en/', locale: 'en_US' },
  ja: { dir: 'ja/', locale: 'ja_JP', spaceless: true, pages: ['about/', 'it-departments/', 'version-3-6/', 'version-3-7/'], elsewhere: ['templates/', 'versions/'] },
};
/** The language the others are made from, and the one a partial language falls back to. */
const SOURCE = 'en';
/** The blocks whose content is one text: the unit of a translation, inline tags included. */
const BLOCK = /<(p|li|h1|h2|h3)(\s[^>]*)?>([\s\S]*?)<\/\1>/g;
const INLINE = ['a', 'b', 'code', 'em'];

const esc = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (value) => esc(value).replace(/"/g, '&quot;');
const unesc = (text) => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&');
const fail = (message) => { throw new Error(message); };
const read = (site, relative) => fs.readFileSync(path.join(site, ...relative.split('/')), 'utf8').replace(/\r\n/g, '\n');
const exists = (site, relative) => fs.existsSync(path.join(site, ...relative.split('/')));

/** The folder of a page in a language, relative to the site root: the English name under the folder of the language, the French name at the root. */
const dirOf = (lang, page) => `${LANGS[lang].dir}${(LANGS[lang].names || {})[page] ?? page}`;
/** The relative address from the folder of a page to another folder of the site. */
const relative = (from, to) => `${path.posix.relative(`/${from}`, `/${to}`) || '.'}/`;

/** Replaces one exact passage, which must occur once. */
function once(html, from, to, where) {
  const parts = html.split(from);
  if (parts.length !== 2) fail(`${where} : passage trouvé ${parts.length - 1} fois au lieu d'une : ${from.slice(0, 70)}`);
  return parts.join(to);
}

/** The public name of the publisher and his address, read in the home page: never typed in a tool or in a table of texts. */
function whoOf(home) {
  const person = [...home.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])).find((node) => node['@type'] === 'Person');
  const mail = /href="mailto:([^"]+)"/.exec(home);
  if (!person || !person.name || !mail) fail('index.html : fiche Person ou lien mailto: introuvable');
  return { author: person.name, email: mail[1] };
}

/** The texts shared by the pages of a language (outils/textes/<language>/site.json), or an empty object without the file. */
function siteTexts(site, lang) {
  const file = `outils/textes/${lang}/site.json`;
  return exists(site, file) ? JSON.parse(read(site, file)) : {};
}

/** The address where a wrong phrasing is reported: a setting of the site (outils/reglages-site.json, "issues"). */
function issuesOf(site) {
  const file = 'outils/reglages-site.json';
  const data = exists(site, file) ? JSON.parse(read(site, file)) : {};
  return typeof data.issues === 'string' ? data.issues : null;
}

/** The line a partial language puts at the foot of each of its pages: how it was translated, and where to report a fault; empty for a language without it. */
function translationNote(site, lang) {
  const note = siteTexts(site, lang).traduction;
  if (!note) return '';
  const issues = issuesOf(site);
  if (!/^https:\/\/[^\s"<>]+$/.test(issues || '')) fail('outils/reglages-site.json : « issues », l\'adresse https des signalements, attendue pour la phrase de traduction');
  return `\n    <p class="foot-copy foot-translation">${esc(note.phrase)}<a href="${attr(issues)}">${esc(note.lien)}</a></p>`;
}

// ---------- a block and its tokens ----------

/** The content of a block as a table of texts writes it: spaces folded, each link as <a1>…</a1> (its tag kept aside), the name and the address of the publisher as {auteur} and {courriel}. */
function toTokens(inner, who) {
  const opens = [];
  let text = inner.replace(/\s+/g, ' ').trim();
  for (const m of text.matchAll(/<\/?([a-z0-9]+)[^>]*>/g)) if (!INLINE.includes(m[1])) fail(`balise <${m[1]}> hors de la liste (${INLINE.join(', ')}) : ${text.slice(0, 70)}`);
  text = text.replace(/<a(\s[^>]*)?>([\s\S]*?)<\/a>/g, (all, attributes, label) => { opens.push(`<a${attributes || ''}>`); return `<a${opens.length}>${label}</a${opens.length}>`; });
  text = text.split(who.email).join('{courriel}').split(who.author).join('{auteur}');
  return { text, opens };
}

/** A translated text back as HTML: each link token once, with the tag of the English block; the code passages those of the English text. */
function fromTokens(translated, source, opens, who, where) {
  let out = translated;
  opens.forEach((open, index) => {
    const n = index + 1;
    if (out.split(`<a${n}>`).length !== 2 || out.split(`</a${n}>`).length !== 2) fail(`${where} : le lien <a${n}> attendu une fois dans : ${translated.slice(0, 70)}`);
    out = out.replace(`<a${n}>`, open).replace(`</a${n}>`, '</a>');
  });
  if (/<\/?a\d*[\s>]/.test(out.replace(/<a\s[^>]*>|<\/a>/g, ''))) fail(`${where} : lien sans son jumeau anglais dans : ${translated.slice(0, 70)}`);
  for (const m of out.matchAll(/<\/?([a-z0-9]+)[^>]*>/g)) if (!INLINE.includes(m[1])) fail(`${where} : balise <${m[1]}> dans : ${translated.slice(0, 70)}`);
  const codes = (text) => [...text.matchAll(/<code>([\s\S]*?)<\/code>/g)].map((m) => m[1]).sort().join('\n');
  if (codes(source) !== codes(translated)) fail(`${where} : les passages <code> ne sont pas ceux de l'anglais dans : ${translated.slice(0, 70)}`);
  for (const token of ['{auteur}', '{courriel}']) if (source.split(token).length !== translated.split(token).length) fail(`${where} : ${token} n'est pas repris comme dans l'anglais : ${translated.slice(0, 70)}`);
  return out.split('{courriel}').join(who.email).split('{auteur}').join(who.author);
}

/** What a reader sees of a piece of HTML: tags and code passages removed, entities decoded, spaces folded. */
const visible = (html) => unesc(html.replace(/<(script|style|code)[\s>][\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

/** A text without the name and the address of the publisher, which a page writes in Latin letters. */
const anonymous = (text, who) => text.split(who.email).join(' ').split(who.author).join(' ');

/** The words in Latin letters of a text that the list kept does not hold. */
function latinLeft(text, kept) {
  const keep = new Set(kept);
  return [...new Set(text.replace(/\{auteur\}|\{courriel\}/g, ' ').match(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’]*/g) || [])].filter((word) => !keep.has(word));
}

/**
 * A piece of an English page in the language of a table: each block replaced by its pair, each text outside the blocks
 * by its label. A block without pair, a pair without block and a text found twice stop everything; a block of kept
 * Latin words alone (the name of the product, an address) stays as it is.
 */
function translate(html, table, ctx) {
  const { who, kept, where } = ctx;
  const pairs = new Map();
  for (const pair of table.textes || []) {
    if (pairs.has(pair.en)) fail(`${where} : le texte anglais est deux fois dans la table : ${pair.en.slice(0, 70)}`);
    if (typeof pair[ctx.lang] !== 'string' || pair[ctx.lang].trim() === '') fail(`${where} : traduction vide de : ${pair.en.slice(0, 70)}`);
    pairs.set(pair.en, pair[ctx.lang]);
  }
  const labels = new Map((table.libelles || []).map((pair) => [pair.en, pair[ctx.lang]]));
  const used = new Set();
  const held = [];
  const withBlocks = html.replace(BLOCK, (all, tag, attributes = '', inner) => {
    if (/<(p|li|ul|ol|h[1-6]|div|section|article)[\s>]/.test(inner)) fail(`${where} : bloc imbriqué dans <${tag}> : ${inner.slice(0, 70)}`);
    const { text, opens } = toTokens(inner, who);
    let made = all;
    if (latinLeft(visible(text.replace(/<\/?a\d+>/g, ' ')), kept).length > 0 || pairs.has(text)) {
      if (!pairs.has(text)) fail(`${where} : texte anglais sans paire : ${text.slice(0, 90)}`);
      if (used.has(text)) fail(`${where} : texte trouvé deux fois dans la page : ${text.slice(0, 70)}`);
      used.add(text);
      made = `<${tag}${attributes}>${fromTokens(pairs.get(text), text, opens, who, where)}</${tag}>`;
    }
    held.push(made);
    return `\u0000${held.length - 1}\u0000`;
  });
  const unused = [...pairs.keys()].filter((text) => !used.has(text));
  if (unused.length > 0) fail(`${where} : ${unused.length} texte(s) de la table absent(s) de la page, le premier : ${unused[0].slice(0, 90)}`);
  // The texts outside the blocks (a button, the skip link): by their label, or kept Latin words
  const withLabels = withBlocks.replace(/>([^<>\u0000]*[^\s<>\u0000][^<>\u0000]*)</g, (all, text) => {
    const plain = unesc(text.trim());
    if (labels.has(plain)) return `>${text.replace(text.trim(), esc(labels.get(plain)))}<`;
    if (latinLeft(plain, kept).length > 0) fail(`${where} : texte hors d'un bloc sans libellé : ${plain.slice(0, 70)}`);
    return all;
  });
  return withLabels.replace(/\u0000(\d+)\u0000/g, (all, index) => held[Number(index)]);
}

// ---------- what every page of a language shares ----------

/** The languages served that have the page: the complete ones, and a partial one that declares it. */
function twinsOf(served, page) {
  return served.filter((lang) => !LANGS[lang].pages || page === '' || LANGS[lang].pages.includes(page) || LANGS[lang].elsewhere.includes(page));
}

/** The buttons of the languages on a page made from a twin: one per language served, to its twin. */
function buttons(served, lang, page, indent, data = false) {
  const here = dirOf(lang, page);
  return twinsOf(served, page).map((code) => {
    const mark = data ? ` data-lang="${code}"` : '';
    return code === lang
      ? `${indent}<a href="./"${mark} aria-current="page">${code.toUpperCase()}</a>`
      : `${indent}<a href="${relative(here, dirOf(code, page))}"${mark} hreflang="${code}" lang="${code}">${code.toUpperCase()}</a>`;
  }).join('\n');
}

/** The group of the language buttons recomposed, and its accessible name when the language has one. */
function switchOf(html, served, lang, page, label, where, data = false) {
  const m = /(<div class="lang" role="group" aria-label=")([^"]*)(">\n)((?:(\s*)<a [^\n]*\n)+)(\s*<\/div>)/.exec(html);
  if (!m) fail(`${where} : groupe des langues introuvable`);
  return html.replace(m[0], `${m[1]}${label ? attr(label) : m[2]}${m[3]}${buttons(served, lang, page, m[5], data)}\n${m[6]}`);
}

/** og:locale of the language, and one og:locale:alternate per other language served that has the page. */
function locales(html, served, lang, page, where) {
  const m = /( *)<meta property="og:locale" content="[^"]*">\n(?: *<meta property="og:locale:alternate" content="[^"]*">\n)*/.exec(html);
  if (!m) fail(`${where} : og:locale introuvable`);
  const others = twinsOf(served, page).filter((code) => code !== lang).map((code) => `${m[1]}<meta property="og:locale:alternate" content="${LANGS[code].locale}">\n`);
  return html.replace(m[0], `${m[1]}<meta property="og:locale" content="${LANGS[lang].locale}">\n${others.join('')}`);
}

/** The alternates of the head are those of the source twin, the same set on each twin: every language served that has the page, and x-default. */
function checkAlternates(html, served, page, where) {
  const found = Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]));
  const expected = Object.fromEntries(twinsOf(served, page).map((code) => [code, `${ORIGIN}/${dirOf(code, page)}`]));
  expected['x-default'] = `${ORIGIN}/${dirOf(SOURCE, page)}`;
  if (JSON.stringify(Object.entries(found).sort()) !== JSON.stringify(Object.entries(expected).sort())) {
    fail(`${where} : les liens hreflang de la page source ne sont pas ceux des langues servies (${Object.keys(expected).join(', ')})`);
  }
}

/** Every local link of a page leads to a file of the site, of the files being written, or to a page another tool makes. */
function checkLinks(site, files, file, html, lang) {
  const base = `${ORIGIN}/${file}`;
  for (const m of html.matchAll(/(?:href|src)="([^"#][^"]*)"/g)) {
    const url = new URL(m[1], base);
    if (url.origin !== ORIGIN || /^(mailto|https?):/.test(m[1])) continue;
    const target = decodeURIComponent(url.pathname.slice(1)).replace(/\/$/, '/index.html') || 'index.html';
    const elsewhere = (LANGS[lang].elsewhere || []).some((page) => target.startsWith(dirOf(lang, page)));
    if (!(target in files) && !exists(site, target) && !elsewhere) fail(`${file} : lien vers ${m[1]}, absent du site`);
  }
}

// ---------- the home page of a language ----------

/**
 * The home page of a language, from index.html and the block of the language in assets/i18n.js: the texts by their
 * data-i18n key, the head, the cards, the buttons of the languages and the addresses. A link to a page the language
 * does not have leads to the page of the source language, and its label ends with the mark of the language (texts.englishMark).
 */
function homePage(site, ctx, lang) {
  const { source, topo, who, served } = ctx;
  const where = `${LANGS[lang].dir}index.html`;
  const block = topo[lang];
  const texts = siteTexts(site, lang);
  const word = (key) => (block[key] === undefined ? fail(`${where} : texte absent du bloc ${lang} de assets/i18n.js : ${key}`) : block[key].split('{auteur}').join(who.author));
  const up = relative(LANGS[lang].dir, '');
  let html = source;

  let count = 0;
  html = html.replace(/<([a-z0-9]+)((?:\s[^>]*?)?\sdata-i18n="([^"]+)"[^>]*)>([\s\S]*?)<\/\1>/g, (all, tag, attributes, key, inner) => {
    if (inner.includes(`<${tag}`) || inner.includes('data-i18n')) fail(`${where} : élément imbriqué sous ${key}`);
    count += 1;
    return `<${tag}${attributes}>${esc(word(key))}</${tag}>`;
  });
  const expected = (source.match(/\sdata-i18n="/g) || []).length;
  if (count !== expected) fail(`${where} : ${count} textes remplacés pour ${expected} attributs data-i18n`);
  // A writing without spaces between its words: two texts side by side (the last two pieces of the title) touch
  if (LANGS[lang].spaceless) html = html.replace(/(<\/[a-z0-9]+>) (<[a-z0-9]+(?:\s[^>]*?)?\sdata-i18n="[^"]+"[^>]*>)/g, '$1$2');
  let labels = 0;
  html = html.replace(/<[^>]*\sdata-i18n-aria="([^"]+)"[^>]*>/g, (tag, key) => { labels += 1; return tag.replace(/aria-label="[^"]*"/, `aria-label="${attr(word(key))}"`); });
  // Two names the page writes without a key: translated when the block of the language has them
  if (block['nav.aria'] !== undefined) html = once(html, '<nav class="nav-links" aria-label="Sections">', `<nav class="nav-links" aria-label="${attr(block['nav.aria'])}">`, where);
  if (block['demo.ai'] !== undefined) html = once(html, '</svg>IA</span>', `</svg>${esc(block['demo.ai'])}</span>`, where);

  html = once(html, '<!-- index.html -->', `<!-- ${where} -->`, where);
  html = once(html, '<!-- Page vitrine de topogenia.com : du récit aux diagrammes, en français et en anglais -->',
    lang === SOURCE
      ? '<!-- Page anglaise de topogenia.com, fabriquée par outils/page-en.cjs à partir de index.html et assets/i18n.js : ne pas modifier à la main -->'
      : `<!-- Page de topogenia.com en « ${lang} », fabriquée par outils/page-en.cjs à partir de index.html et assets/i18n.js : ne pas modifier à la main -->`, where);
  html = once(html, '<html lang="fr">', `<html lang="${lang}">`, where);
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(word('meta.title'))}</title>`);
  html = html.replace(/(<meta name="description" content=")[^"]*(")/, `$1${attr(word('meta.desc'))}$2`);
  html = html.replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${attr(word('meta.title'))}$2`);
  html = html.replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${attr(word('meta.og'))}$2`);
  html = html.replace(/(<meta property="og:image:alt" content=")[^"]*(")/, `$1${attr(word('meta.ogalt'))}$2`);
  const url = `${ORIGIN}/${LANGS[lang].dir}`;
  html = once(html, `<meta property="og:url" content="${ORIGIN}/">`, `<meta property="og:url" content="${url}">`, where);
  html = once(html, `<link rel="canonical" href="${ORIGIN}/">`, `<link rel="canonical" href="${url}">`, where);
  html = locales(html, served, lang, '', where);
  checkAlternates(html, served, '', where);

  // The card of the software: the description of the language and the address of this page; the card of the author: his title
  html = once(html, `"name": "Topogenia",\n    "url": "${ORIGIN}/",`, `"name": "Topogenia",\n    "url": "${url}",`, where);
  html = html.replace(/("description": ")[^"]*(",)/, `$1${word('meta.ld').replace(/"/g, '\\"')}$2`);
  html = once(html, '"jobTitle": "Architecte logiciel",', `"jobTitle": "${word('meta.jobtitle').replace(/"/g, '\\"')}",`, where);

  // The first story of the demonstration, as the page shows it before its script runs
  const stories = topo.stories[lang] || topo.stories[topo.fallback] || fail(`${where} : récits absents de assets/i18n.js`);
  html = html.replace(/(<span id="demo-project">)[^<]*(<\/span>)/, `$1${esc(stories[0].project)}$2`);
  html = html.replace(/(<span class="chip-code" id="demo-code">)[^<]*(<\/span>)/, `$1${esc(stories[0].code)}$2`);

  html = switchOf(html, served, lang, '', texts.langLabel, where, true);

  // The other pages: beside this one under the folder of the language, or the page of the source language where the language does not have it
  for (const page of ['templates/', 'versions/', 'it-departments/', 'about/', 'free-swimlane-diagram-software-offline/']) {
    const from = `href="${dirOf('fr', page)}"`;
    const has = twinsOf([lang], page).length > 0;
    if (!has && !texts.englishMark) fail(`${where} : la marque des pages en anglais (englishMark) attendue dans outils/textes/${lang}/site.json`);
    if (!has) {
      for (const m of html.matchAll(new RegExp(`${from.replace(/[/.]/g, '\\$&')}[^>]*>([^<]*)<`, 'g'))) {
        if (!unesc(m[1]).endsWith(texts.englishMark)) fail(`${where} : le libellé du lien vers ${page}, page en anglais, finit par ${texts.englishMark}`);
      }
    }
    if (!html.includes(from)) fail(`${where} : lien ${from} introuvable`);
    html = html.split(from).join(`href="${has ? page : relative(LANGS[lang].dir, dirOf(SOURCE, page))}"`);
  }
  html = html.replace(/(href|src)="(assets\/|favicon\.svg|mentions-legales\.html|confidentialite\.html)/g, `$1="${up}$2`);
  html = html.replace(/href="(\.\.\/)+(mentions-legales|confidentialite)\.html"/g, (all) => `${all.slice(0, -1)}?lang=${lang}"`);
  const note = translationNote(site, lang);
  if (note) html = html.replace(/(<p class="foot-copy">[^\n]*<\/p>)(\n {2}<\/footer>)/, `$1${note.replace(/\n {4}/, '\n    ')}$2`);
  return { html, count, labels };
}

// ---------- the pages a partial language makes from their English twin ----------

function metaOf(html, table, name, pattern, ctx) {
  const pair = (table.meta || {})[name] || fail(`${ctx.where} : meta.${name} absent de la table`);
  const m = pattern.exec(html) || fail(`${ctx.where} : ${name} introuvable dans la page anglaise`);
  const english = unesc(m[2]).split(ctx.who.author).join('{auteur}');
  if (english !== pair.en) fail(`${ctx.where} : meta.${name} de la table n'est plus celui de la page anglaise`);
  return html.replace(m[0], `${m[1]}${attr(pair[ctx.lang].split('{auteur}').join(ctx.who.author))}${m[3]}`);
}

/** The page of a partial language from its English twin and its table of texts. */
function twinPage(site, ctx, lang, page, home) {
  const { who, served } = ctx;
  const where = `${dirOf(lang, page)}index.html`;
  const from = `${dirOf(SOURCE, page)}index.html`;
  const tableFile = `outils/textes/${lang}/${page.replace(/\/$/, '')}.json`;
  if (!exists(site, tableFile)) fail(`${where} : table des textes ${tableFile} absente`);
  const table = JSON.parse(read(site, tableFile));
  const texts = siteTexts(site, lang);
  const sub = { who, lang, where, kept: ctx.kept };
  let html = read(site, from);
  checkAlternates(html, served, page, from);

  const [top, body] = html.split(/(?=<body)/);
  if (body === undefined) fail(`${from} : <body> introuvable`);
  let head = top;
  head = once(head, `<!-- ${from} -->`, `<!-- ${where} -->`, where);
  head = head.replace(/\n<!-- [^\n]*-->\n<html/, `\n<!-- Page de topogenia.com en « ${lang} », fabriquée par outils/page-en.cjs à partir de ${from} et ${tableFile} : ne pas modifier à la main -->\n<html`);
  head = once(head, `<html lang="${SOURCE}">`, `<html lang="${lang}">`, where);
  head = metaOf(head, table, 'title', /(<title>)([^<]*)(<\/title>)/, sub);
  head = metaOf(head, table, 'description', /(<meta name="description" content=")([^"]*)(")/, sub);
  head = metaOf(head, table, 'og:title', /(<meta property="og:title" content=")([^"]*)(")/, sub);
  head = metaOf(head, table, 'og:description', /(<meta property="og:description" content=")([^"]*)(")/, sub);
  const [urlFrom, urlTo] = [`${ORIGIN}/${dirOf(SOURCE, page)}`, `${ORIGIN}/${dirOf(lang, page)}`];
  head = once(head, `<meta property="og:url" content="${urlFrom}">`, `<meta property="og:url" content="${urlTo}">`, where);
  head = once(head, `<link rel="canonical" href="${urlFrom}">`, `<link rel="canonical" href="${urlTo}">`, where);
  head = locales(head, served, lang, page, where);

  let made = translate(switchOf(body, served, lang, page, texts.langLabel, where), table, sub);
  made = made.replace(/\?lang=[a-z]+"/g, `?lang=${lang}"`);
  const note = translationNote(site, lang);
  if (note) made = made.replace(/(<p class="foot-copy">[^\n]*<\/p>)(\n {2}<\/footer>)/, `$1${note}$2`);
  const shown = visible(/<main[\s\S]*?<\/main>/.exec(made)[0]);
  const left = latinLeft(anonymous(visible(made), ctx.who), ctx.kept);
  if (left.length > 0) fail(`${where} : mots latins hors de la liste gardée (outils/textes/${lang}/mots-latins.json) : ${left.join(', ')}`);

  // The structured data, recomposed: the questions are headings of the page and the answers are in its text, word for word; the card of the author is the one of the home page of the language
  head = head.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (all, json) => {
    const data = JSON.parse(json);
    if (data['@type'] === 'Person') return /<script type="application\/ld\+json">\s*\{[^<]*"@type": "Person"[\s\S]*?<\/script>/.exec(home)[0];
    if (data['@type'] !== 'FAQPage') fail(`${where} : données structurées ${data['@type']} sans règle de fabrication`);
    const titles = new Map((table.textes || []).map((pair) => [unesc(pair.en), unesc(pair[lang])]));
    const answers = new Map((table.faq || []).map((pair) => [pair.en.split('{auteur}').join(who.author), pair[lang].split('{auteur}').join(who.author)]));
    data.inLanguage = lang;
    data.url = urlTo;
    for (const question of data.mainEntity) {
      const [name, answer] = [titles.get(question.name), answers.get(question.acceptedAnswer.text)];
      if (!name || !answer) fail(`${where} : question ou réponse de FAQPage sans paire : ${question.name}`);
      if (!shown.includes(answer)) fail(`${where} : la réponse de FAQPage n'est pas mot pour mot dans la page : ${answer.slice(0, 50)}`);
      question.name = name;
      question.acceptedAnswer.text = answer;
    }
    return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2).replace(/^/gm, '  ')}\n  </script>`;
  });
  return `${head}${made}`;
}

/** confidentialite.html with the block of a partial language, made from the English block and its table; put after the English block, or in place of the one already there. */
function privacyBlock(site, ctx, lang, html) {
  const where = `confidentialite.html, bloc ${lang}`;
  const tableFile = `outils/textes/${lang}/confidentialite.json`;
  if (!exists(site, tableFile)) fail(`${where} : table des textes ${tableFile} absente`);
  const table = JSON.parse(read(site, tableFile));
  const block = (code) => new RegExp(`    <article lang="${code}" data-lang-block="${code}"( hidden)?>\\n[\\s\\S]*?\\n    </article>\\n`);
  const own = new RegExp(`\\n    <article lang="${lang}" data-lang-block="${lang}"[^>]*>\\n[\\s\\S]*?\\n    </article>\\n`);
  const without = html.replace(own, '');
  const english = block(SOURCE).exec(without) || fail(`${where} : bloc anglais introuvable`);
  let made = translate(english[0], table, { who: ctx.who, lang, where, kept: ctx.kept });
  made = once(made, `<article lang="${SOURCE}" data-lang-block="${SOURCE}"${english[1] || ''}>`, `<article lang="${lang}" data-lang-block="${lang}" hidden>`, where);
  const left = latinLeft(anonymous(visible(made), ctx.who), ctx.kept);
  if (left.length > 0) fail(`${where} : mots latins hors de la liste gardée : ${left.join(', ')}`);
  return without.replace(english[0], () => `${english[0]}\n${made}`);
}

/** sitemap.xml with the pages made here for the partial languages: each entry is the one of its English twin at its own address; every entry already there is kept. */
function sitemap(xml, pages) {
  let out = xml;
  for (const [lang, page] of pages) {
    const url = `${ORIGIN}/${dirOf(lang, page)}`;
    if (out.includes(`<loc>${url}</loc>`)) continue;
    const twin = `<loc>${ORIGIN}/${dirOf(SOURCE, page)}</loc>`;
    const entry = [...out.matchAll(/ {2}<url>\n[\s\S]*?<\/url>\n/g)].map((m) => m[0]).find((e) => e.includes(twin)) || `  <url>\n    ${twin}\n  </url>\n`;
    out = once(out, '</urlset>', `${entry.replace(twin, `<loc>${url}</loc>`)}</urlset>`, 'sitemap.xml');
  }
  return out;
}

// ---------- the whole ----------

/** Every file made here, as { path relative to the site: content }; nothing is written. */
function buildAll(site) {
  const source = read(site, 'index.html');
  const context = { window: {} };
  vm.runInNewContext(read(site, 'assets/i18n.js'), context);
  const topo = context.window.TOPO;
  const who = whoOf(source);
  // A language is served when its home page is made: the block of the language is in assets/i18n.js
  const served = Object.keys(LANGS).filter((lang) => LANGS[lang].written || topo[lang] !== undefined);
  const files = {};
  const report = [];
  const added = [];
  let privacy = null;
  for (const lang of served.filter((code) => !LANGS[code].written)) {
    const keptFile = `outils/textes/${lang}/mots-latins.json`;
    const ctx = { source, topo, who, served, kept: exists(site, keptFile) ? JSON.parse(read(site, keptFile)).mots : [] };
    const home = homePage(site, ctx, lang);
    files[`${LANGS[lang].dir}index.html`] = home.html;
    report.push(`${LANGS[lang].dir}index.html : ${home.count} textes et ${home.labels} noms accessibles`);
    if (!LANGS[lang].pages) continue;
    added.push([lang, '']);
    for (const page of LANGS[lang].pages) {
      files[`${dirOf(lang, page)}index.html`] = twinPage(site, ctx, lang, page, home.html);
      added.push([lang, page]);
    }
    privacy = privacyBlock(site, ctx, lang, privacy ?? read(site, 'confidentialite.html'));
    // The line of the translation, at the foot of the page, shown with the labels of the language
    const mark = `<p class="foot-copy foot-translation" data-lang-block="${lang}" hidden>`;
    privacy = privacy.split('\n').filter((line) => !line.includes(mark)).join('\n');
    const note = translationNote(site, lang).replace('<p class="foot-copy foot-translation">', mark);
    if (note) privacy = once(privacy, '\n  </footer>', `${note}\n  </footer>`, 'confidentialite.html');
    report.push(`${LANGS[lang].pages.map((page) => `${dirOf(lang, page)}index.html`).join(', ')} et le bloc ${lang} de confidentialite.html`);
  }
  if (privacy !== null) files['confidentialite.html'] = privacy;
  if (added.length > 0) files['sitemap.xml'] = sitemap(read(site, 'sitemap.xml'), added);
  for (const lang of served.filter((code) => !LANGS[code].written)) {
    for (const page of ['', ...(LANGS[lang].pages || [])]) {
      const file = `${dirOf(lang, page)}index.html`;
      if (!(file in files)) fail(`${file} : page déclarée, non fabriquée`);
      checkLinks(site, files, file, files[file], lang);
    }
  }
  return { files, report, served };
}

/** The skeleton of a table of texts for a piece of an English page: each block that needs a pair, in the order of the page, its translation empty. */
function skeleton(html, who, kept) {
  const textes = [];
  for (const m of html.matchAll(BLOCK)) {
    const { text } = toTokens(m[3], who);
    if (latinLeft(visible(text.replace(/<\/?a\d+>/g, ' ')), kept).length > 0) textes.push({ en: text });
  }
  return textes;
}

module.exports = { buildAll, translate, toTokens, fromTokens, skeleton, whoOf, translationNote, siteTexts, visible, latinLeft, twinsOf, dirOf, sitemap, LANGS, SOURCE, FRENCH, ORIGIN };
