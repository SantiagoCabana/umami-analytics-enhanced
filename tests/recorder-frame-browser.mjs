// Run: node --test tests/recorder-frame-browser.mjs
// Opt-in: FRAME_PARENT_ATTRS='{"data-...":"..."}' FRAME_CHILD_ATTRS='{"data-...":"..."}' node --test tests/recorder-frame-browser.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';

const parentOrigin = 'http://parent.test';
const childOrigin = 'http://child.test';
const secret = 'SYNTHETIC_PASSWORD_7341';
const childText = 'SYNTHETIC_CHILD_CONTENT_7341';
const mutation = 'SYNTHETIC_CHILD_AFTER_START_7341';
const stoppedMutation = 'SYNTHETIC_CHILD_AFTER_STOP_7341';
const attrs = values =>
  Object.entries(values)
    .map(([key, value]) => {
      assert.match(key, /^data-[a-z0-9-]+$/);
      return `${key}="${String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')}"`;
    })
    .join(' ');

async function scenario(parentAttrs = {}, childAttrs = {}, manual = false, dynamic = false) {
  const { outputFiles } = await build({
    entryPoints: ['src/recorder/index.js'],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    define: { __COLLECT_API_HOST__: '""' },
  });
  const script = outputFiles[0].text;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
  });
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  const requests = [];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const tag = extra =>
    `<script>window.umami={getSession:()=>({cache:'synthetic-cache'})}</script><script src="/recorder.js" data-website-id="synthetic" data-host-url="${parentOrigin}" ${attrs(extra)}></script>`;
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (![parentOrigin, childOrigin].includes(url.origin)) return route.abort();
    if (url.pathname === '/recorder.js')
      return route.fulfill({ contentType: 'application/javascript', body: script });
    if (url.pathname === '/api/websites/synthetic/recorder')
      return route.fulfill({
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({
          enabled: true,
          replayEnabled: true,
          sampleRate: 1,
          maskLevel: 'moderate',
        }),
      });
    if (url.pathname === '/api/record' && request.method() === 'POST') {
      requests.push({ frame: request.frame().url(), body: request.postDataJSON() });
      return route.fulfill({
        status: 200,
        headers: { 'access-control-allow-origin': '*' },
        body: '{}',
      });
    }
    if (request.method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'GET,POST,OPTIONS',
          'access-control-allow-headers': 'content-type,x-umami-cache',
        },
      });
    if (url.pathname !== '/') return route.abort();
    const child = url.origin === childOrigin;
    const body = child
      ? `<p id="synthetic-child-marker">${childText}</p><input value="${secret}"><div id="change"></div>${tag(childAttrs)}`
      : `<p>SYNTHETIC_PARENT_CONTENT_7341</p><input value="${secret}"><iframe src="${childOrigin}/"></iframe>${tag({ ...(manual ? { 'data-recording-mode': 'manual' } : {}), ...parentAttrs })}`;
    return route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html><body>${body}</body></html>`,
    });
  });
  try {
    await page.goto(`${parentOrigin}/`, { waitUntil: 'load' });
    const child = page.frame({ url: `${childOrigin}/` });
    assert.ok(child, 'child frame loaded');
    await page.waitForFunction(() => window.umamiRecorder);
    if (dynamic)
      await page.evaluate(
        origin => window.umamiRecorder.authorizeFrame(document.querySelector('iframe'), origin),
        childOrigin,
      );
    if (manual) await page.evaluate(() => window.umamiRecorder.start());
    await page.waitForTimeout(1000);
    await child.locator('#change').evaluate((element, text) => {
      element.textContent = text;
    }, mutation);
    await page.waitForTimeout(2500);
    await page.evaluate(() => window.umamiRecorder.stop());
    await page.waitForTimeout(500);
    const beforeStop = requests.length;
    await child.locator('#change').evaluate((element, text) => {
      element.textContent = text;
    }, stoppedMutation);
    await page.waitForTimeout(2500);
    const parentEvents = requests
      .filter(r => r.frame.startsWith(parentOrigin) && r.body.type === 'record')
      .flatMap(r => r.body.payload.events);
    return { parentEvents, requests, errors, beforeStop };
  } finally {
    await browser.close();
  }
}

test('normal mode records the parent without importing cross-origin iframe content', async () => {
  const { parentEvents, errors } = await scenario();
  const replay = JSON.stringify(parentEvents);
  assert.ok(
    parentEvents.some(event => event.type === 2),
    'parent full snapshot received',
  );
  assert.ok(replay.includes('SYNTHETIC_PARENT_CONTENT_7341'));
  assert.ok(!replay.includes(childText), 'cross-origin content is not recorded by default');
  assert.ok(!replay.includes(secret), 'input value is masked');
  assert.deepEqual(errors, []);
});

test('dynamic frame authorization joins the private child to the parent replay', async () => {
  const { parentEvents, requests, errors } = await scenario(
    { 'data-frame-dynamic': 'true' },
    {
      'data-frame-origins': parentOrigin,
      'data-frame-mode': 'child',
      'data-frame-private': 'true',
    },
    true,
    true,
  );
  const replay = JSON.stringify(parentEvents);
  assert.ok(replay.includes('SYNTHETIC_PARENT_CONTENT_7341'));
  assert.ok(replay.includes('synthetic-child-marker'), 'child snapshot reached parent');
  assert.ok(!replay.includes(childText), 'child text is masked');
  assert.ok(!replay.includes(mutation), 'child mutations are masked');
  assert.ok(!replay.includes(secret), 'inputs are masked');
  assert.equal(
    requests.filter(r => r.frame.startsWith(childOrigin) && r.body.type === 'record').length,
    0,
  );
  assert.deepEqual(errors, []);
});

const enabled = process.env.FRAME_PARENT_ATTRS && process.env.FRAME_CHILD_ATTRS;
test('opt-in combines iframe replay, masks inputs and stops capture', {
  skip: !enabled && 'set FRAME_PARENT_ATTRS and FRAME_CHILD_ATTRS to the integration attributes',
}, async () => {
  const { parentEvents, requests, errors, beforeStop } = await scenario(
    JSON.parse(process.env.FRAME_PARENT_ATTRS),
    JSON.parse(process.env.FRAME_CHILD_ATTRS),
    true,
  );
  const replay = JSON.stringify(parentEvents);
  assert.ok(replay.includes('SYNTHETIC_PARENT_CONTENT_7341'), 'parent snapshot');
  assert.ok(replay.includes(childText), 'child snapshot reaches parent replay');
  assert.ok(replay.includes(mutation), 'child mutation reaches parent replay');
  assert.ok(!replay.includes(secret), 'neither frame exposes the input value');
  assert.ok(!replay.includes(stoppedMutation), 'child mutation after stop is absent');
  assert.equal(
    requests.filter(r => r.frame.startsWith(childOrigin) && r.body.type === 'record').length,
    0,
    'child does not upload an independent replay',
  );
  assert.equal(
    requests
      .slice(beforeStop)
      .filter(r => r.frame.startsWith(parentOrigin) && r.body.type === 'record').length,
    0,
    'no parent replay uploads after stop',
  );
  assert.deepEqual(errors, []);
});
