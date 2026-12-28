# topogenia.com

**Français** · [English](#english)

La vitrine de [Topogenia](https://topogenia.com) : du récit aux diagrammes.

Site statique (HTML, CSS, JavaScript) publié par GitHub Pages : aucune bibliothèque, aucun cookie, aucune ressource
chargée d'un tiers. Une seule étape de construction : la page anglaise `en/index.html` et les pages japonaises
(`ja/`) sont fabriquées par `node outils/page-en.cjs` à partir de `index.html`, de `assets/i18n.js`, des pages anglaises
et des tables de textes de `outils/textes/` ; la relancer après toute modification de l'un d'eux.

## Aperçu local

Servir le dossier par un serveur statique (en `file://`, le navigateur bloque les polices), par exemple
`python -m http.server 4173`, puis ouvrir `http://localhost:4173/`.

## Contenu

- `index.html` : la page, en français ; l'anglais et les récits de la démonstration sont dans `assets/i18n.js`.
- `en/index.html` : la page anglaise, fabriquée (ne pas la modifier à la main) ; les deux pages sont reliées par des
  liens `hreflang`.
- `logiciel-diagramme-couloirs-gratuit-hors-ligne/index.html` et `en/free-swimlane-diagram-software-offline/index.html` :
  la page qui répond à une recherche, dans chaque langue ; écrites à la main, reliées par des liens `hreflang`.
- `a-propos/index.html` et `en/about/index.html` : qui est derrière Topogenia (auteur, éditeur, propriétaire), dans
  chaque langue ; écrites à la main, reliées par des liens `hreflang`. Leur bloc `FAQPage` reprend mot pour mot les
  questions et les réponses du texte visible, et leur fiche `Person` est celle de l'accueil ; toutes les pages y mènent
  depuis leur pied de page (`outils/a-propos.test.cjs` le vérifie).
- `ja/` : le japonais, **langue partielle**. Le français et l'anglais ont toutes les pages ; une langue partielle a son
  accueil (`ja/index.html`, fabriqué de `index.html` et de son bloc de `assets/i18n.js`), les pages qu'elle déclare dans
  `LANGS`, en tête de `outils/pages-langue.cjs` (`ja/about/`, `ja/it-departments/`), sa galerie et sa page des versions,
  chacune à l'adresse anglaise sous son dossier. Aucune de ses pages n'est écrite à la main : une page déclarée est
  fabriquée de sa jumelle anglaise et de sa table `outils/textes/<langue>/<page>.json`, une paire `en` / `ja` par bloc
  (`p`, `li`, `h1` à `h3`), les liens notés `<a1>…</a1>`, le nom et l'adresse de l'éditeur `{auteur}` et `{courriel}`.
  Un texte anglais sans paire, une paire sans texte, un texte trouvé deux fois, un lien ou un passage `<code>` perdu, ou
  un mot latin resté hors de `outils/textes/<langue>/mots-latins.json` arrêtent la fabrication : modifier une page
  anglaise oblige à compléter la table. `outils/textes/<langue>/site.json` porte les textes communs (libellé du choix
  de langue, marque « page en anglais », phrase qui dit comment le site a été traduit, dont le lien de signalement est
  la clé `issues` de `outils/reglages-site.json`), `versions.json` ceux de la page des versions.
- Les langues entre elles : chaque page porte un bouton par langue servie (la jumelle de la page, sinon l'accueil de sa
  rubrique dans cette langue, sinon l'accueil de la langue) et, dans son en-tête, un lien `hreflang` par jumelle
  existante, elle-même comprise, plus `x-default` vers l'anglais : le même jeu sur chaque jumelle. Un lien d'une page
  japonaise vers une page qui n'existe qu'en anglais le dit dans son libellé. `outils/langues.test.cjs` le vérifie sur
  toutes les pages, avec l'absence de lien mort.
- `robots.txt`, `sitemap.xml` : pour les moteurs de recherche.
- `mentions-legales.html` : mentions légales et confidentialité du site, en français et en anglais ; demandée en
  japonais (`?lang=ja`), elle montre l'anglais, le dit, et garde ses libellés et son retour en japonais.
- `confidentialite.html` : politique de confidentialité de l'application, en français, en anglais et en japonais (le
  bloc japonais est fabriqué du bloc anglais et de `outils/textes/ja/confidentialite.json`). Sans `?lang=` ni langue
  retenue, elle suit la langue du navigateur. Les langues de ces deux pages se lisent dans la page (`data-lang`,
  `data-home`, `data-lang-fallback`) : `assets/legal.js` n'en nomme aucune.
- `modeles/` et `en/templates/` : la galerie de modèles (une page par domaine, les `.pmap`, les collections `.pmaps`,
  `sha256.txt`, les images), 16 domaines, fabriquée à partir des modèles par **une seule commande** :
  `node outils/galerie-tout.cjs <dossier des modèles> <dossier des images> [--sans-image]` (elle enchaîne
  `galerie.cjs fichiers`, `galerie.cjs pages` puis `blog.cjs` pour `llms.txt` et `sitemap.xml`) ; `--sans-image` montre
  sans figure un modèle dont l'image n'est pas encore prise (la liste est affichée), à retirer pour la publication.
  Textes dans `outils/galerie-domaines.json` et `outils/galerie-mode-d-emploi.json` ; ne pas modifier à la main.
- Les langues de la galerie : le français et l'anglais sur chacun des domaines ; une autre langue (le japonais,
  `ja/templates/`) est partielle et se déclare par domaine, en entier ou pas du tout : son nom et sa collection dans
  `outils/galerie-domaines.json` (`names.<langue>`, `collection.<langue>`) et ses modèles `.<langue>.pmap`, ceux du
  français nom pour nom. Elle n'est servie que si un domaine la déclare : sinon la galerie reste celle du français et de
  l'anglais, à l'octet. Son accueil liste ses seuls domaines et mène à l'accueil anglais ; sur un domaine qui ne l'a
  pas, son bouton mène à son accueil, sans `hreflang`. Ses textes sont une ligne de `LANGS` et de `PREFIX`, en tête de
  `outils/galerie.cjs` (la clé `englishHome` fait d'une ligne une langue partielle), et son entrée dans
  `outils/galerie-mode-d-emploi.json`, exigée quand ce fichier existe. Une langue déclarée sans sa ligne, ou à moitié,
  arrête la fabrication.
- `versions/`, `en/versions/` et `ja/versions/` : la page des versions et son flux Atom, fabriqués par `node outils/versions.cjs` à partir de
  `outils/versions.json` (`--brouillon` tant que les dates et empreintes de la version à venir sont vides). La même commande met l'accueil à la dernière version de ce fichier (numéro, bouton, lien de l'empreinte, bandeau) puis relance `page-en.cjs` ; un ZIP du serveur n'est proposé que si `versions.json` en liste un (clé `server`, absente tant qu'aucun n'est fabriqué). La ligne de licence de la galerie se remplit par un seul réglage : `"licence": "CC0 1.0"` dans `outils/galerie-domaines.json`, puis `galerie-tout.cjs`.
- `blog/` et `en/blog/` : le blog, fabriqué par `node outils/blog.cjs` à partir de `outils/articles/` ; la même commande
  écrit `llms.txt`, dont les lignes de chaque langue (site, à propos, galerie, versions) sont dans
  `outils/llms-liens.json` (une seule fois).
  **Le blog est en pause, exclu de la 3.4 et de la 3.5** (`"blog": false` dans `outils/reglages-site.json` : ni pages, ni adresses dans `llms.txt`
  et `sitemap.xml`) ; pour le réactiver, mettre `true` et relancer `node outils/blog.cjs`.
- `outils/*.test.cjs` : les essais des générateurs, `node --test "outils/*.test.cjs"`. L'essai des classes de coupe
  (`outils/coupe.test.cjs`) lit la source du produit par la variable `TOPOGENIA_SOURCES` (le dossier du dépôt de
  Topogenia) ; sans elle, il échoue, il ne se saute pas.
- `assets/coupe.js` : la coupe des libellés dessinés sur l'accueil, pour toute écriture ; ses classes de caractères
  sont copiées du produit (`web/src/shared/text/lineBreak.classes.json`), jamais modifiées ici. Les styles propres aux
  écritures japonaise, chinoise et coréenne sont dans `assets/site.css`, tous sous `:lang(...)`, avec les polices du
  système.
- `assets/site.css`, `assets/site.js`, `assets/legal.js`, `assets/galerie.*`, `assets/versions.*`, `assets/blog.css` : styles
  et comportements.
- `assets/fonts/` : police Inter, sous licence SIL Open Font License 1.1.
- `og-image.png` : image de partage (1200 x 630).

## Droits

© 2026 Peter Barcauti. Textes, illustrations et code de ce site : tous droits réservés. La police Inter est distribuée
sous SIL Open Font License 1.1 (`assets/fonts/Inter-OFL-1.1.txt`). Contact : Peter.Barcauti@topogenia.com.

---

## English

The showcase of [Topogenia](https://topogenia.com): from story to diagrams.

A static site (HTML, CSS, JavaScript) published by GitHub Pages: no library, no cookie, nothing loaded from third
parties. One build step: the English page `en/index.html` and the Japanese pages (`ja/`) are made by
`node outils/page-en.cjs` from `index.html`, `assets/i18n.js`, the English pages and the tables of texts in
`outils/textes/`; run it again after changing any of them.

**Languages**: French and English have every page. Japanese (`ja/`) is a partial language: its home page, the pages it
declares in `LANGS` at the top of `outils/pages-langue.cjs`, its gallery and its versions page, each at the English
address under its folder, none written by hand. A declared page is made from its English twin and its table
`outils/textes/<language>/<page>.json` (one `en` / `ja` pair per block); an English text without pair, a pair without
text or a Latin word left outside `mots-latins.json` stops the build. Every page has one button per language served
(the twin, else the home of its section, else the home of the language) and one `hreflang` link per existing twin plus
`x-default` to English. `confidentialite.html` has a Japanese block, made the same way; `mentions-legales.html` asked
in Japanese shows English and says so. The cut of the labels drawn on the home page (`assets/coupe.js`) copies the
character classes of the product; `outils/coupe.test.cjs` compares them through `TOPOGENIA_SOURCES` and fails without
it.

**Local preview**: serve the folder with a static server (browsers block the fonts over `file://`), for example
`python -m http.server 4173`, then open `http://localhost:4173/`.

**Who is behind Topogenia**: `a-propos/index.html` and `en/about/index.html`, hand-written (author, publisher, owner);
their `FAQPage` block repeats the questions and answers of the visible text word for word, their `Person` card is the
one of the home page, and every page links to them from its footer (checked by `outils/a-propos.test.cjs`).

**Contents, added with the template gallery**: `modeles/` and `en/templates/` (the gallery: pages, `.pmap` files, `.pmaps`
collections, `sha256.txt`, images), 16 domains, all rebuilt from the models by one command,
`node outils/galerie-tout.cjs <models folder> <images folder> [--sans-image]` (it runs `galerie.cjs fichiers`, `galerie.cjs pages`, then
`blog.cjs` for `llms.txt` and `sitemap.xml`; `--sans-image` shows a model without figure while its image is not taken yet, to drop at publication); `versions/` and `en/versions/` (the versions page and its Atom feed), made by
`node outils/versions.cjs` from `outils/versions.json` (it also stamps the home page with the latest version, then runs `page-en.cjs`; the server ZIP is offered only when `versions.json` lists one; the gallery licence line is filled by one setting, `"licence": "CC0 1.0"` in `outils/galerie-domaines.json`); `blog/` and `en/blog/`, made by `node outils/blog.cjs` (the blog is paused, left out of 3.4 and 3.5: `"blog": false` in `outils/reglages-site.json`, set `true` and run it again to bring it back), which also
writes `llms.txt` (the gallery and versions links live once in `outils/llms-liens.json`). Do not edit generated pages by
hand. Tests: `node --test "outils/*.test.cjs"`.

**Rights**: © 2026 Peter Barcauti. Texts, illustrations and code of this site: all rights reserved. The Inter typeface
is distributed under the SIL Open Font License 1.1 (`assets/fonts/Inter-OFL-1.1.txt`). Contact:
Peter.Barcauti@topogenia.com.
