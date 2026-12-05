import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  readOriginalDocument,
  sourcePath,
} from '../build/upstream-hintphone.mjs';
const manifest = JSON.parse(
  readFileSync(new URL('../upstream.json', import.meta.url), 'utf8'),
);
test('all 238 original source/asset files are unchanged', () => {
  assert.equal(Object.keys(manifest.files).length, 238);
  for (const [file, hash] of Object.entries(manifest.files)) {
    const bytes = readFileSync(
      new URL('../../힌트폰/' + file, import.meta.url),
    );
    assert.equal(createHash('sha256').update(bytes).digest('hex'), hash, file);
  }
});
test('React uses exact original markup, scripts, styles and asset data', () => {
  const html = readFileSync(sourcePath, 'utf8');
  const doc = readOriginalDocument();
  assert.deepEqual(
    doc.scripts,
    [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(
      (m) => m[1],
    ),
  );
  assert.equal(doc.scripts.length, 2);
  assert.equal(
    doc.bodyHtml,
    html
      .match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)[1]
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ''),
  );
  for (const style of html.matchAll(/<style\b[^>]*>[\s\S]*?<\/style>/gi))
    assert.ok((doc.headHtml + doc.bodyHtml).includes(style[0]));
});
