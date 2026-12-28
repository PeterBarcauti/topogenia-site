// coupe.test.cjs
// Tests of the cut of the labels drawn on the home page (assets/coupe.js, the rule of the product, decision 147): the French and English labels keep the lines they had, a Japanese or Chinese line never starts nor ends with a sign that may not, no Latin word and no number is cut, two lines at most, the width counted in half widths by grapheme, and the classes are those of the product, read through TOPOGENIA_SOURCES (the folder of the sources of the product; without it this test fails, it is not skipped). Run from the site root: node --test "outils/*.test.cjs"

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const site = path.resolve(__dirname, '..');
const coupe = require('../assets/coupe.js');
const { wrap, widthOf, graphemesOf, piecesOf, abridge, CLASSES } = coupe;
const read = (relative) => fs.readFileSync(path.join(site, ...relative.split('/')), 'utf8');
const TOPO = (() => { const context = { window: {} }; vm.runInNewContext(read('assets/i18n.js'), context); return context.window.TOPO; })();

/** The cut the home page had before the rule of the product, kept here as the reference of French and English. */
const before = (label, maxChars) => {
  const lines = [];
  let line = '';
  for (const word of label.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= maxChars || !line) line = next; else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  if (lines.length > 2) lines.splice(1, lines.length - 1, `${lines.slice(1).join(' ').slice(0, maxChars - 1)}…`);
  return lines;
};
/** Every label the home page draws in a language: the steps of its stories and those of the playground. */
const labelsOf = (lang) => [...TOPO.stories[lang].flatMap((story) => story.steps.map((step) => step[4])), ...TOPO.words[lang].playground.steps, ...TOPO.words[lang].playground.lanes].filter((label) => label !== '');
const WIDTHS = [8, 10, 12, 13, 14, 15, 16, 18, 20];
const CHINESE = ['提交采购申请并等待部门经理审批', '审批金额超过 12,500 元的订单（含税）', '「确认收货」后通知财务付款。', '供应商发票与订单核对，差异需说明！', '使用 Excel 导出 2026 年的数据'];
const JAPANESE = ['購入依頼を提出して上長の承認を待つ', '12,500 円を超える注文（税込）を承認', '「納品を確認」ステップを詳しく分ける。', 'サプライヤーの請求書をチェックします', 'Excel で 2026 年のデータをエクスポート', '支払いは ¥30,000 まで、割引は 15% です', 'ちょっと待ってください、ユーザーへ通知'];

test('the_french_and_english_labels_keep_their_lines', () => {
  let seen = 0;
  for (const lang of ['fr', 'en']) {
    for (const label of labelsOf(lang)) {
      for (const width of [13, 14, 15, 16]) {
        assert.deepEqual(wrap(label, width), before(label, width), `${lang}, ${width}: ${label}`);
        seen += 1;
      }
    }
  }
  assert.ok(seen >= 200, `${seen} cuts compared`);
  // The widths the page really uses
  const script = read('assets/site.js');
  assert.ok(script.includes('const { wrap, widthOf } = window.TOPO_COUPE;'), 'site.js takes the cut from coupe.js');
  assert.doesNotMatch(script, /const wrap = \(/, 'site.js has no cut of its own');
});

test('a_japanese_or_chinese_line_obeys_the_rule', () => {
  const noStart = new Set(Array.from(CLASSES.noStart));
  const noEnd = new Set(Array.from(CLASSES.noEnd));
  const labels = [...labelsOf('ja'), ...TOPO.words.ja.prompts, ...JAPANESE, ...CHINESE];
  assert.ok(labels.length > 40);
  for (const label of labels) {
    const whole = new Set(label.match(/[A-Za-z]+|[¥$]?\d[\d.,]*%?/g) || []);
    for (const width of WIDTHS) {
      const lines = wrap(label, width);
      assert.ok(lines.length >= 1 && lines.length <= 2, `${width}: ${label}: two lines at most`);
      lines.forEach((line, index) => {
        const signs = graphemesOf(line);
        assert.ok(!noStart.has(signs[0]), `${width}: ${label}: the line « ${line} » starts with a sign that may not`);
        const last = signs[signs.length - 1];
        assert.ok(!noEnd.has(last), `${width}: ${label}: the line « ${line} » ends with an opening sign`);
        // A piece wider than a line stays whole on its line; every other line holds in the width
        if (piecesOf(line).length > 1) assert.ok(widthOf(line) <= width, `${width}: ${label}: « ${line} » is ${widthOf(line)} half widths`);
        // No Latin word and no number cut: what a line holds of them is whole
        for (const part of line.match(/[A-Za-z]+|[¥$]?\d[\d.,]*%?/g) || []) assert.ok(whole.has(part) || (index === 1 && line.endsWith('…')), `${width}: ${label}: « ${part} » is a piece of a word or of a number`);
      });
      // Nothing lost nor added but the spaces of the cut, unless the second line is abridged
      if (!lines[lines.length - 1].endsWith('…') || label.endsWith('…')) assert.equal(lines.join('').replace(/\s/g, ''), label.replace(/\s/g, ''), `${width}: ${label}`);
    }
  }
});

test('the_japanese_labels_of_the_home_page_hold_in_their_boxes', () => {
  // The steps of the stories are drawn 13 to 16 half widths wide: a Japanese label holds in two lines without being abridged
  for (const label of labelsOf('ja')) {
    for (const width of [13, 14, 15, 16]) {
      const lines = wrap(label, width);
      assert.ok(lines.length <= 2 && !lines[lines.length - 1].endsWith('…'), `${width}: ${label} is abridged: ${lines.join(' / ')}`);
    }
  }
});

test('the_width_counts_half_widths_by_grapheme', () => {
  assert.equal(widthOf('abc'), 3);
  assert.equal(widthOf('日本語'), 6);
  assert.equal(widthOf('ｶﾅ'), 2, 'half-width katakana: one half width each');
  assert.equal(widthOf('Ａ１'), 4, 'full-width letters and digits');
  assert.equal(widthOf('…'), 1, 'the ellipsis counts one');
  assert.equal(widthOf('e\u0301'), 1, 'a letter and its mark: one grapheme');
  assert.equal(widthOf('か\u3099'), 2, 'a kana and its voiced mark: one wide grapheme');
  assert.equal(widthOf('申請を承認？'), 12);
  assert.equal(widthOf('AI アシスタント'), 15);
  assert.deepEqual(graphemesOf('e\u0301a'), ['e\u0301', 'a']);
});

test('numbers_signs_and_doubled_signs_stay_together', () => {
  const pieces = (text) => piecesOf(text).map((piece) => piece.text);
  assert.ok(pieces('合計12,500円').includes('12,500'), 'a number with its separator');
  assert.ok(pieces('割引15%です').includes('15%'), 'a number and its suffix');
  assert.ok(pieces('上限¥30,000まで').includes('¥30,000'), 'a prefix and its number');
  assert.ok(pieces('待って……ください').some((piece) => piece.includes('……')), 'a doubled ellipsis is not parted');
  assert.ok(pieces('Excelで出力').includes('Excel'), 'a Latin word is one piece');
  assert.ok(!pieces('確認（税込）').some((piece) => piece === '（' || piece.startsWith('）')), 'a bracket stays with what it holds');
  assert.ok(pieces('ユーザー').every((piece) => !piece.startsWith('ー')), 'the long vowel mark never starts a piece');
  assert.ok(pieces('ちょっと').every((piece) => !/^[ょっ]/.test(piece)), 'a small kana never starts a piece');
});

test('the_second_line_is_abridged_at_a_place_the_rule_allows', () => {
  const lines = wrap('購入依頼を提出して上長の承認を待ってから発注する', 12);
  assert.equal(lines.length, 2);
  assert.ok(lines[1].endsWith('…') && widthOf(lines[1]) <= 12, lines[1]);
  assert.ok(widthOf(lines[0]) <= 12, lines[0]);
  assert.equal(abridge('abcdefghij', 6), 'abcde…', 'a text with spaces only is cut by grapheme, as before');
  assert.ok(widthOf(abridge('日本語のテキストを短くする', 9)) <= 9);
  assert.ok(!/[（「]…$/.test(abridge('確認して（税込）を承認する', 10)), 'never cut after an opening sign');
});

test('the_classes_are_those_of_the_product', () => {
  const sources = process.env.TOPOGENIA_SOURCES;
  assert.ok(sources, 'TOPOGENIA_SOURCES is not set: give the folder of the sources of the product, this test is not skipped');
  const file = path.join(sources, 'web', 'src', 'shared', 'text', 'lineBreak.classes.json');
  assert.ok(fs.existsSync(file), `the classes of the product are not at ${path.join('web', 'src', 'shared', 'text', 'lineBreak.classes.json')} under TOPOGENIA_SOURCES`);
  const product = JSON.parse(fs.readFileSync(file, 'utf8'));
  const keys = Object.keys(CLASSES);
  assert.deepEqual(Object.fromEntries(keys.map((key) => [key, product[key]])), JSON.parse(JSON.stringify(CLASSES)), 'copy the classes of the product again into assets/coupe.js');
  // What the site knowingly leaves: the writings cut by a dictionary of words (none on the site), the hyphen of a code (a Latin word is one piece here) and the half width of a closing bracket (a drawing rule of the product). Any other key of the product must be copied.
  const left = ['file', 'description', 'breakBetweenWords', 'codeHyphen', 'closingHalfWide'];
  assert.deepEqual(Object.keys(product).filter((key) => !keys.includes(key)).sort(), left.sort(), 'a class of the product that assets/coupe.js neither copies nor leaves knowingly');
});

test('coupe_js_is_loaded_before_site_js_on_each_home_page_and_names_no_language', () => {
  for (const file of ['index.html', 'en/index.html', 'ja/index.html']) {
    const html = read(file);
    const [cut, page] = [html.indexOf('assets/coupe.js" defer></script>'), html.indexOf('assets/site.js" defer></script>')];
    assert.ok(cut > 0 && page > cut, `${file}: coupe.js then site.js`);
  }
  const script = read('assets/coupe.js');
  assert.ok(!script.includes('\r'));
  assert.ok(!/[\u2014\u2015]/.test(script), 'the dashes of the doubled signs are written as escapes');
  assert.doesNotMatch(read('assets/site.js').replace(/^\s*\/\/.*$/gm, ''), /=== '(fr|en|ja)'|\[\s*'(fr|en|ja)'\s*\]/, 'site.js names no language');
  // The rules of the family of writings are all under :lang(...)
  const css = read('assets/site.css');
  const added = css.slice(css.indexOf(':lang(ja)'), css.indexOf('/* legal notice page */'));
  assert.ok(added.length > 200);
  for (const line of added.split('\n').filter((text) => text.includes('{'))) assert.ok(line.slice(0, line.indexOf('{')).includes(':lang('), `site.css: « ${line.slice(0, 60)} » outside :lang(...)`);
});
