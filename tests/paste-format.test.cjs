const test = require('node:test');
const assert = require('node:assert/strict');
const {
  insertPastedText,
  normalizePastedText,
} = require('../lib/paste-format.cjs');

test('AC-1: PDF line break representations normalize to LF', () => {
  const pasted = 'one\r\ntwo\rthree\u2028four\u2029five';
  assert.equal(normalizePastedText(pasted), 'one\ntwo\nthree\nfour\nfive');
});

test('AC-2: spaces, tabs, blank lines and bullets are preserved', () => {
  const pasted = '\t• first item\n\n  - second item  \n\tcontinued';
  assert.equal(normalizePastedText(pasted), pasted);
});

test('AC-3: numbered items merged by a PDF become separate lines', () => {
  const pasted =
    '1. First item. 2. Second item. 3. Third item.\n' +
    'continued. 4. Fourth item.';
  assert.equal(
    normalizePastedText(pasted),
    '1. First item.\n2. Second item.\n3. Third item.\n' +
      'continued.\n4. Fourth item.',
  );
});

test('AC-4: versions and decimals do not become numbered lists', () => {
  const pasted =
    'Version 2.1, build 3.4 and 7 items. Section 2 remains inline.';
  assert.equal(normalizePastedText(pasted), pasted);
});

test('pasted text replaces only the selected range and positions the cursor', () => {
  assert.deepEqual(
    insertPastedText('before SELECTED after', 'one\r\ntwo', 7, 15),
    {
      value: 'before one\ntwo after',
      selectionStart: 14,
      selectionEnd: 14,
    },
  );
});
