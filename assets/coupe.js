// coupe.js
// La coupe des libellés de la démonstration et de la carte d'essai, pour toute écriture : la règle du produit (décision 147), dont les classes de caractères sont copiées ici de son fichier de données (web/src/shared/text/lineBreak.classes.json ; outils/coupe.test.cjs compare la copie à la source). Ce qui ne commence pas une ligne, ce qui ne la termine pas, ce qui ne se sépare pas (un nombre et son signe, deux signes doublés) ; la largeur se compte en demi-chasses, une grappe de pleine chasse en vaut deux ; un libellé tient en deux lignes, la seconde abrégée par « … ». Aucun code de langue : seules les classes de caractères décident. Chargé avant site.js.

(function (factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.TOPO_COUPE = api;
}(function () {
  'use strict';

  // The classes of the product, copied key for key (never edited here: copy the file of the product again)
  const CLASSES = {
    "breakBetweenCharacters": {
      "scripts": [
        "Han",
        "Hiragana",
        "Katakana",
        "Hangul",
        "Bopomofo",
        "Yi"
      ],
      "ranges": [
        "3000-303F",
        "3250-32FF",
        "3300-33FF",
        "FE30-FE4F",
        "FE58-FE58",
        "FE5F-FE66",
        "FE68-FE68",
        "FE6B-FE6B",
        "FF00-FFE6",
        "1F200-1F2FF"
      ]
    },
    "withSpaces": [
      "Latin"
    ],
    "noStart": "、。，．,.）)〕］]｝}〉》」』】〙〗〟’”»｠〛〞⦆︶︸︺︼︾﹀﹂﹄﹈︑︒︘﹐﹒﹚﹜﹞！？!?：；:;‼⁇⁈⁉‽/·‧︐︓︔︕︖︙﹔﹕﹖﹗៖ー〜～…‥⋯・ゝゞヽヾ々〻〵〼ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶㇰㇱㇲㇳㇴㇵㇶㇷㇸㇹㇺㇻㇼㇽㇾㇿ𛄲𛅐𛅑𛅒𛅕𛅤𛅥𛅦𛅧𖿲𖿳゛゜%％‰℃°′″‱¢￠℉﹪‐-゠–｡｣､･ｧｨｩｪｫｬｭｮｯｰ",
    "noEnd": "（(〔［[｛{〈《「『【〘〖〝‘“«｟｢〚⦅︵︷︹︻︽︿﹁﹃﹇︗﹙﹛﹝¥￥$＄£￡€₩￦",
    "doubled": [
      "…",
      "‥",
      "\u2015",
      "\u2014",
      "─",
      "！？!?‼"
    ],
    "prefix": "¥￥$＄£€＃#№￡₩￦﹩+−±",
    "suffix": "%％‰℃°",
    "insideNumber": ".,，．"
  };

  const ELLIPSIS = '\u2026';
  // The characters drawn about one em wide (the pattern of the product, lineBreak.ts): two half widths
  const WIDE = /^[\u{1100}-\u{115F}\u{2E80}-\u{A4CF}\u{AC00}-\u{D7A3}\u{F900}-\u{FAFF}\u{FE30}-\u{FE4F}\u{FF00}-\u{FF60}\u{FFE0}-\u{FFE6}\u{20000}-\u{3FFFD}]/u;
  const range = (text) => text.split('-').map((hex) => `\\u{${hex}}`).join('-');
  const BY_CHARACTER = new RegExp(`^[${CLASSES.breakBetweenCharacters.scripts.map((script) => `\\p{scx=${script}}`).join('')}${CLASSES.breakBetweenCharacters.ranges.map(range).join('')}]`, 'u');
  // A character a writing with spaces shares with the writings above stays a sign of the writing with spaces
  const WITH_SPACES = new RegExp(`^[${CLASSES.withSpaces.map((script) => `\\p{scx=${script}}`).join('')}]`, 'u');
  const setOf = (signs) => new Set(Array.from(signs));
  const NO_START = setOf(CLASSES.noStart);
  const NO_END = setOf(CLASSES.noEnd);
  const PREFIX = setOf(CLASSES.prefix);
  const SUFFIX = setOf(CLASSES.suffix);
  const INSIDE_NUMBER = setOf(CLASSES.insideNumber);
  const DOUBLED = new Map(CLASSES.doubled.flatMap((group, index) => Array.from(group, (sign) => [sign, index])));
  const DIGIT = /^\p{Nd}/u;
  const SPACE = /^\s/u;

  const segmenter = typeof Intl === 'object' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  /** The graphemes of a text: a letter with its marks, each one. */
  const graphemesOf = (text) => (segmenter ? Array.from(segmenter.segment(text), (part) => part.segment) : Array.from(text));
  const first = (grapheme) => (grapheme === undefined ? '' : String.fromCodePoint(grapheme.codePointAt(0)));
  const isWide = (grapheme) => WIDE.test(grapheme);
  /** The width of a text in half widths, by grapheme: a wide one counts two, the ellipsis one. */
  const widthOf = (text) => graphemesOf(text).reduce((sum, grapheme) => sum + (isWide(grapheme) ? 2 : 1), 0);
  const byCharacter = (character) => BY_CHARACTER.test(character) && !WITH_SPACES.test(character);
  const doubles = (before, after) => DOUBLED.has(before) && DOUBLED.get(before) === DOUBLED.get(after);

  /** True where the two graphemes around `at` belong to a number: two digits, a sign and its digit, a separator between two digits. */
  function inNumber(graphemes, at) {
    const [before, after] = [first(graphemes[at - 1]), first(graphemes[at])];
    if (DIGIT.test(before)) return DIGIT.test(after) || SUFFIX.has(after) || (INSIDE_NUMBER.has(after) && DIGIT.test(first(graphemes[at + 1])));
    if (PREFIX.has(before)) return DIGIT.test(after);
    return INSIDE_NUMBER.has(before) && DIGIT.test(after) && DIGIT.test(first(graphemes[at - 2]));
  }

  /** For each grapheme, whether a line may break before it: at a space, or between two characters where the rule lets them part; never before the first. */
  function breaksOf(graphemes) {
    return graphemes.map((grapheme, at) => {
      if (at === 0) return false;
      const [before, after] = [first(graphemes[at - 1]), first(grapheme)];
      if (SPACE.test(after) || SPACE.test(before)) return true;
      if (NO_START.has(after) || NO_END.has(before) || inNumber(graphemes, at) || doubles(before, after)) return false;
      return byCharacter(before) || byCharacter(after);
    });
  }

  /** The pieces of a text a line never breaks inside, each with the space that follows it: a word of a writing with spaces is one piece. */
  function piecesOf(text) {
    const pieces = [];
    for (const word of text.split(/\s+/u)) {
      if (word === '') continue;
      if (pieces.length > 0) pieces[pieces.length - 1].space = true;
      const graphemes = graphemesOf(word);
      const breaks = breaksOf(graphemes);
      let start = 0;
      for (let at = 1; at <= graphemes.length; at += 1) {
        if (at < graphemes.length && !breaks[at]) continue;
        pieces.push({ text: graphemes.slice(start, at).join(''), space: false });
        start = at;
      }
    }
    return pieces;
  }

  /** A text cut short to hold in the width with the ellipsis after it; where the text has places to break between characters, it is cut at one of them, never inside a Latin word or a number. */
  function abridge(text, width) {
    const graphemes = graphemesOf(text);
    const breaks = breaksOf(graphemes);
    const spaced = !breaks.some((may, at) => may && !SPACE.test(first(graphemes[at])) && !SPACE.test(first(graphemes[at - 1])));
    let at = graphemes.length;
    while (at > 0 && widthOf(graphemes.slice(0, at).join('')) > width - 1) at -= 1;
    if (!spaced) while (at > 0 && at < graphemes.length && (!breaks[at] || NO_END.has(first(graphemes[at - 1])))) at -= 1;
    return `${graphemes.slice(0, at).join('').trimEnd()}${ELLIPSIS}`;
  }

  /** A label cut in at most two lines of `width` half widths: a piece wider than a line stays whole, the second line is abridged. */
  function wrap(label, width) {
    const lines = [];
    let [line, gap, taken] = ['', false, 0];
    const pieces = piecesOf(label);
    let second = null;
    pieces.forEach((piece, index) => {
      if (second === null && lines.length === 1 && line === '') second = index;
      const next = line ? `${line}${gap ? ' ' : ''}${piece.text}` : piece.text;
      if (widthOf(next) <= width || !line) line = next;
      else {
        lines.push(line);
        if (lines.length === 1) second = index;
        line = piece.text;
      }
      gap = piece.space;
      taken = index;
    });
    if (line) lines.push(line);
    if (lines.length > 2) {
      const rest = pieces.slice(second).map((piece, index, all) => (piece.space && index < all.length - 1 ? `${piece.text} ` : piece.text)).join('');
      lines.splice(1, lines.length - 1, abridge(rest, width));
    }
    return lines;
  }

  return { wrap, widthOf, piecesOf, breaksOf, graphemesOf, abridge, CLASSES };
}));
