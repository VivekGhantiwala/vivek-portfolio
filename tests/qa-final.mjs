import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const out = process.env.TMPDIR || 'C:/Users/LENOVO/AppData/Local/hermes/cache/scratch';
const dist = path.resolve('dist');
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const relative = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.resolve(dist, '.' + (relative === '/' ? '/index.html' : relative));
  if (!file.startsWith(dist + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
let browser;
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = process.env.TEST_URL || `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--enable-unsafe-swiftshader', '--no-proxy-server', '--disable-gpu-sandbox'] });
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (res) => { if (res.status() >= 400) errors.push(`HTTP ${res.status()}: ${res.url()}`); });
  await page.goto(url + '?qa=1', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelector('#stage-tier-label')?.textContent === 'MANIFOLD LIVE');
  await page.waitForTimeout(600);
  const roles = await page.evaluate(() => ({ h1: parseFloat(getComputedStyle(document.querySelector('h1')).fontSize), body: parseFloat(getComputedStyle(document.body).fontSize) }));
  assert.ok(roles.h1 / roles.body > 3);

  // Live WebGL frame pacing, not the old DOM-only fallback benchmark.
  const pacing = await page.evaluate(() => new Promise((resolve) => {
    const gaps = []; let prev; let count = 0;
    function frame(t) {
      if (prev !== undefined) gaps.push(t - prev);
      prev = t; count++;
      if (count % 4 === 0) window.scrollTo(0, (count / 150) * (document.querySelector('#flight-track').offsetHeight - innerHeight));
      if (count < 150) { requestAnimationFrame(frame); return; }
      const sorted = gaps.toSorted((a, b) => a - b);
      resolve({ frames: gaps.length, medianMs: +sorted[Math.floor(sorted.length * .5)].toFixed(2), p95Ms: +sorted[Math.floor(sorted.length * .95)].toFixed(2), worstMs: +sorted.at(-1).toFixed(2), over50ms: gaps.filter(v => v > 50).length });
    }
    requestAnimationFrame(frame);
  }));

  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(out, 'portfolio-desktop-final.png') });
  await page.click('[data-motion-toggle]');
  assert.equal(await page.getAttribute('[data-motion-toggle]', 'aria-pressed'), 'true');
  await page.locator('#datapilot-wb').scrollIntoViewIfNeeded();
  await page.click('[data-dp-preset="sensor"]');
  assert.match(await page.locator('#dp-shap-list').innerText(), /Temp Drift/i);
  const bar = await page.locator('.shap-fill').first().evaluate(el => ({ width: el.style.width, transform: el.style.transform }));
  assert.match(bar.transform, /scaleX/);
  await page.screenshot({ path: path.join(out, 'portfolio-datapilot-final.png') });

  await page.click('[data-case-study="datapilot-ai"]');
  assert.equal(await page.locator('dialog').evaluate(el => el.open), true);
  assert.equal(await page.evaluate(() => document.querySelector('dialog').contains(document.activeElement)), true);
  for (let i = 0; i < 8; i++) await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.querySelector('dialog').contains(document.activeElement)), true, 'Dialog focus escaped');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('dialog').evaluate(el => el.open), false);
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.caseStudy), 'datapilot-ai');

  await page.locator('#router-wb').scrollIntoViewIfNeeded();
  for (let i = 0; i < 3; i++) await page.click(`[data-node-idx="${i}"]`);
  assert.equal(await page.locator('#router-live-count').innerText(), '0 ALIVE · 5 BYPASSED');
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.nodeIdx), '2');
  await page.keyboard.press('Space');
  assert.equal(await page.getAttribute('[data-node-idx="2"]', 'aria-pressed'), 'true');

  // Force a draw failure only AFTER mount; a failed PMREM warm-up is not proof of loop recovery.
  await page.evaluate(() => {
    const canvas = document.querySelector('#gl-world canvas');
    const gl = canvas.getContext('webgl2');
    for (const name of ['drawArrays','drawArraysInstanced','drawElements','drawElementsInstanced']) {
      gl[name] = () => { throw new Error('QA forced post-mount draw failure'); };
    }
  });
  await page.waitForFunction(() => document.querySelector('#stage-tier-label')?.textContent === 'STATIC SCHEMATIC');
  assert.equal(await page.locator('#gl-world canvas').count(), 0);
  assert.equal(await page.locator('[data-webgl-fallback]').isVisible(), true);
  assert.deepEqual(errors, []);
  await page.close();

  const responsive = [];
  for (const width of [320, 390, 768, 1024, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    await p.goto(url, { waitUntil: 'networkidle' });
    const layout = await p.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth, headings: [...document.querySelectorAll('h1,h2')].map(el => ({ text: el.textContent.trim(), right: el.getBoundingClientRect().right })) }));
    assert.ok(layout.overflow <= 1, `${width}px horizontal overflow: ${layout.overflow}`);
    assert.ok(layout.headings.every(h => h.right <= width + 1), `${width}px heading overflow`);
    assert.equal(await p.locator('[data-mode-controls]').isVisible(), false);
    for (const id of ['datapilot-wb','alphasentry-wb','router-wb','bio']) {
      await p.locator('#'+id).scrollIntoViewIfNeeded();
      assert.equal(await p.locator('#'+id+' h2').first().isVisible(), true);
    }
    await p.evaluate(() => scrollTo(0, 0));
    if (width === 390) {
      const bounds = await p.locator('[data-webgl-fallback] svg').boundingBox();
      const title = await p.locator('h1').boundingBox();
      assert.ok(bounds.y >= 62 && bounds.y + bounds.height < title.y, 'Mobile schematic overlaps header or headline');
      await p.screenshot({ path: path.join(out, 'portfolio-mobile-final.png') });
    }
    responsive.push({ width, overflow: layout.overflow });
    await ctx.close();
  }
  const rm = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await rm.goto(url, { waitUntil: 'networkidle' });
  await rm.waitForFunction(() => document.querySelector('#stage-tier-label')?.textContent === 'MANIFOLD LIVE');
  await rm.emulateMedia({ reducedMotion: 'reduce' });
  await rm.waitForFunction(() => document.querySelector('#stage-tier-label')?.textContent === 'STATIC SCHEMATIC');
  assert.equal(await rm.locator('#gl-world canvas').count(), 0);
  await rm.close();

  const result = { status: 'PASS', url, pacing, responsive, verified: ['live WebGL scroll pacing', 'SHAP presets', 'pause/resume control', 'native dialog focus containment and Escape', 'keyboard router toggle and all-down state', 'post-mount render-error fallback', '320–1440px layouts', 'live reduced-motion change'], screenshotsDir: out };
  fs.writeFileSync(path.join(out, 'portfolio-final-qa.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
} finally {
  await browser?.close();
  server.close();
}
