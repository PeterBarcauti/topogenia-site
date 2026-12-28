// legal.js
// Langue des pages des mentions légales et de la confidentialité, lue dans la page : ses langues sont les boutons de son sélecteur (data-lang, avec l'accueil de chacune dans data-home), sa langue de secours l'attribut data-lang-fallback. Langue demandée : ?lang= dans l'adresse, sinon celle de la vitrine d'où vient le visiteur, sinon, pour une page marquée data-lang-default="browser", la première langue du navigateur que la page offre (la confidentialité, ouverte depuis le Microsoft Store), sinon la langue de la page. Langue montrée : la langue demandée si la page a son bloc, sinon la langue de secours, avec une ligne qui le dit. Jamais une page vide.

(function (factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else api.start(window, document);
}(function () {
  'use strict';

  /**
   * The language asked for and the language shown, pure. `offered`: the languages of the buttons; `blocks`: the
   * languages the page has its text in; `asked`: ?lang= of the address; `kept`: the language kept by the site;
   * `browser`: the languages of the browser when the page follows them, else null; `page`: the language of the page.
   * An unknown language is ignored. The language kept comes before the one of the browser.
   */
  function choose({ offered, blocks, fallback, asked, kept, browser, page }) {
    const known = (lang) => typeof lang === 'string' && offered.includes(lang);
    const ofBrowser = () => {
      const first = browser.map((tag) => String(tag).toLowerCase().split('-')[0]).find(known);
      return first ?? (known(fallback) ? fallback : page);
    };
    const wanted = known(asked) ? asked : known(kept) ? kept : browser ? ofBrowser() : page;
    const shown = blocks.includes(wanted) ? wanted : blocks.includes(fallback) ? fallback : page;
    return { wanted, shown };
  }

  function start(win, doc) {
    const store = {
      get: (key) => { try { return win.localStorage.getItem(key); } catch { return null; } },
      set: (key, value) => { try { win.localStorage.setItem(key, value); } catch { /* private window */ } }
    };
    const root = doc.documentElement;
    const page = root.lang;
    const buttons = [...doc.querySelectorAll('.lang button')];
    const offered = buttons.map((button) => button.dataset.lang);
    const homes = Object.fromEntries(buttons.map((button) => [button.dataset.lang, button.dataset.home ?? './']));
    const fallback = root.dataset.langFallback ?? page;
    // The texts of the page (one article per language) and its labels (the back link, the footer)
    const articles = [...doc.querySelectorAll('article[data-lang-block]')];
    const labels = [...doc.querySelectorAll('[data-lang-block]')].filter((node) => !articles.includes(node));
    const notices = [...doc.querySelectorAll('[data-lang-notice]')];
    const blocks = articles.map((article) => article.dataset.langBlock);
    const labelled = new Set(labels.map((label) => label.dataset.langBlock));
    const titles = { [page]: doc.title };
    for (const lang of offered) {
      const title = root.getAttribute(`data-title-${lang}`);
      if (title) titles[lang] = title;
    }
    const back = doc.getElementById('back-link');
    const brand = doc.querySelector('a.brand');
    // Les liens d'une page légale à l'autre gardent la langue demandée : sans elle, l'autre page reprendrait son défaut
    const legal = [...doc.querySelectorAll('a[href]')].filter((link) => /^(mentions-legales|confidentialite)\.html(\?|$)/.test(link.getAttribute('href')));

    const apply = (wanted, shown) => {
      const said = labelled.has(wanted) ? wanted : shown;
      root.lang = shown;
      doc.title = titles[shown] ?? titles[page];
      if (back) back.href = homes[wanted];
      if (brand) brand.setAttribute('href', homes[wanted]);
      for (const link of legal) link.setAttribute('href', `${link.getAttribute('href').split('?')[0]}?lang=${wanted}`);
      for (const article of articles) article.hidden = article.dataset.langBlock !== shown;
      for (const label of labels) label.hidden = label.dataset.langBlock !== said;
      for (const notice of notices) notice.hidden = wanted === shown || notice.dataset.langNotice !== wanted;
      for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.lang === wanted));
    };
    const pick = (asked, kept) => choose({
      offered, blocks, fallback, asked, kept, page,
      browser: root.dataset.langDefault === 'browser' ? [...(win.navigator.languages || []), win.navigator.language || ''] : null
    });

    for (const button of buttons) {
      button.addEventListener('click', () => {
        store.set('topogenia.lang', button.dataset.lang);
        const { wanted, shown } = pick(button.dataset.lang, null);
        apply(wanted, shown);
      });
    }
    const first = pick(new URLSearchParams(win.location.search).get('lang'), store.get('topogenia.lang'));
    apply(first.wanted, first.shown);
  }

  return { choose, start };
}));
