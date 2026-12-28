// page-en.cjs
// Fabrique les pages de chaque langue autre que le français (décision 150) : en/index.html et ja/index.html à partir de index.html et des textes de assets/i18n.js ; pour une langue partielle (le japonais), ses pages déclarées à partir de leur jumelle anglaise et de leur table de textes (outils/textes/<langue>/), son bloc de confidentialite.html et ses entrées de sitemap.xml. Les règles sont dans outils/pages-langue.cjs. Tout est calculé avant d'écrire : une faute n'écrit rien.
// Usage, depuis la racine du site : node outils/page-en.cjs ; à relancer après toute modification de index.html, de assets/i18n.js, d'une page anglaise jumelle ou d'une table de textes. Le nom du fichier est gardé : outils/versions.cjs le lance.

'use strict';

const fs = require('fs');
const path = require('path');
const { buildAll } = require('./pages-langue.cjs');

const site = path.resolve(__dirname, '..');
try {
  const { files, report } = buildAll(site);
  for (const [relative, content] of Object.entries(files)) {
    const file = path.join(site, ...relative.split('/'));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  for (const line of report) console.log(line);
} catch (error) {
  console.error(`ERREUR : ${error.message}`);
  process.exit(1);
}
