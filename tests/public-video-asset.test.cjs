const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { closeSync, openSync, readFileSync, readSync, statSync } = require('node:fs');
const path = require('node:path');

const assetPath = path.join(__dirname, '..', 'public', 'selfIntroduction.mp4');
const expectedSha256 =
  'b7699be1ea86c774e6ff56cd7916f82222c3e75848f162b4b87383ee8f6a72ee';

test('AC-1: /selfIntroduction.mp4 maps to a valid MP4 public asset', () => {
  const stats = statSync(assetPath);
  assert.ok(stats.isFile(), 'public/selfIntroduction.mp4 should be a file');
  assert.ok(stats.size > 0, 'public/selfIntroduction.mp4 should not be empty');

  const header = Buffer.alloc(12);
  const descriptor = openSync(assetPath, 'r');
  try {
    assert.equal(readSync(descriptor, header, 0, header.length, 0), 12);
  } finally {
    closeSync(descriptor);
  }

  assert.equal(path.extname(assetPath), '.mp4');
  assert.equal(header.subarray(4, 8).toString('ascii'), 'ftyp');
  assert.match(header.subarray(8, 12).toString('ascii'), /^(isom|mp41|mp42)$/);
});

test('AC-2: published video preserves the source content hash', () => {
  const hash = createHash('sha256').update(readFileSync(assetPath)).digest('hex');
  assert.equal(hash, expectedSha256);
});
