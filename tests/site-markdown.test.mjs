import assert from 'node:assert/strict';
import test from 'node:test';
import { headingSlug } from '../site/markdown.mjs';

test('heading anchors preserve inline formatting and Unicode documentation links', () => {
  assert.equal(headingSlug('Use <code>whenReady()</code> now'), 'use-whenready-now');
  assert.equal(headingSlug('  Vídeo: ação & pixels  '), 'vídeo-ação--pixels');
  assert.equal(headingSlug('data-id / snake_case'), 'data-id--snake_case');
});

test('nested malformed tags cannot reappear in heading anchors', () => {
  assert.equal(headingSlug('<scrip<script>t>alert(1)</script>'), 'alert1');
  assert.equal(headingSlug('<em<em>><strong>Readiness</strong></em>'), 'readiness');
});

test('incomplete tags and attribute delimiters stay inert in anchors', () => {
  const slug = headingSlug('<script " onload=alert(1) & \' >Pending <');
  assert.equal(slug, 'pending');
  assert.doesNotMatch(slug, /[<>"'&=]/u);
});
