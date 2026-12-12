import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const DIST_DIR = path.resolve('dist');
const SCREENSHOT_DIR = process.env.TMPDIR || process.env.TEMP || path.resolve('.qa-tmp');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanPath = (req.url || '/').split('?')[0];
      const filePath = path.join(DIST_DIR, cleanPath === '/' ? 'index.html' : cleanPath);
      if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function findChrome() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  return candidates.find((p) => fs.existsSync(p));
}

async function run() {
  const { server, url } = await startStaticServer();
  const executablePath = findChrome();
  if (!executablePath) throw new Error('Chrome/Edge executable not found');

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--headless=new', '--enable-unsafe-swiftshader', '--no-proxy-server', '--disable-gpu-sandbox'],
  });

  try {
    // 1. Desktop WebGL + Interactive Smoke Check
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
    });

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => {
      const el = document.getElementById('stage-tier-label');
      return el && el.textContent === 'MANIFOLD LIVE';
    }, { timeout: 10000 });
    await page.waitForTimeout(450);

    const overflowDesktop = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    assert.equal(overflowDesktop, false, 'Desktop horizontal overflow detected');

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'qa-station0-hero.png') });

    // Verify 3D canvas pixel buffer mutates across scroll stations & mode toggles
    const sampleStage = async () =>
      await page.locator('#gl-world canvas').screenshot().then((b) => b.toString('base64'));

    const shotHero = await sampleStage();
    await page.click('[data-shape="helix"]');
    await page.waitForTimeout(350);

    await page.locator('#datapilot-wb').scrollIntoViewIfNeeded();
    await page.waitForTimeout(650);
    await page.click('[data-dp-preset="credit"]');
    await page.waitForTimeout(450);
    const shotDataPilot = await sampleStage();
    assert.notEqual(shotHero, shotDataPilot, 'Scrolling to Station 1 did not update 3D Manifold canvas');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'qa-station1-datapilot.png') });

    await page.locator('#alphasentry-wb').scrollIntoViewIfNeeded();
    await page.waitForTimeout(650);
    await page.click('[data-regime="shock"]');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'qa-station2-alphasentry.png') });

    await page.locator('#router-wb').scrollIntoViewIfNeeded();
    await page.waitForTimeout(650);
    await page.click('[data-node-idx="3"]');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'qa-station3-router.png') });

    // Test Case Study Drawer opens and closes cleanly
    await page.click('[data-case-study="llm-router"]');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('#case-drawer-backdrop').evaluate((el) => el.classList.contains('is-open')), true);
    await page.click('#drawer-close');
    await page.waitForTimeout(150);

    await page.locator('#bio').scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'qa-station4-archive.png') });

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'qa-desktop-footer.png') });

    assert.deepEqual(errors, [], `Desktop errors: ${errors.join('; ')}`);
    await ctx.close();

    // 2. Scroll Budget Sweep (WebGL disabled -> measures pure DOM/Lenis/GSAP CLS & Long Tasks)
    const sweepCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const sweepPage = await sweepCtx.newPage();
    await sweepPage.addInitScript(() => {
      window.__qaCls = 0;
      window.__qaLongTasks = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) window.__qaCls += entry.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__qaLongTasks.push({ start: entry.startTime, duration: entry.duration });
        }
      }).observe({ type: 'longtask', buffered: true });
    });

    await sweepPage.goto(`${url}/?nowebgl=1`, { waitUntil: 'networkidle' });
    await sweepPage.waitForTimeout(350);
    const sweepStart = await sweepPage.evaluate(() => performance.now());
    const maxY = await sweepPage.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y <= maxY; y += 600) {
      await sweepPage.evaluate((pos) => window.scrollTo(0, pos), y);
      await sweepPage.waitForTimeout(60);
    }
    const { cls, postLoadLongTasks } = await sweepPage.evaluate((startTs) => ({
      cls: window.__qaCls,
      postLoadLongTasks: window.__qaLongTasks.filter((t) => t.start > startTs && t.duration > 100),
    }), sweepStart);
    assert.ok(cls < 0.1, `CLS exceeded 0.1: ${cls}`);
    assert.equal(
      postLoadLongTasks.length,
      0,
      `Long tasks >100ms during scroll sweep: ${JSON.stringify(postLoadLongTasks)}`
    );
    await sweepCtx.close();

    // 3. Reduced Motion Check
    const rmCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto(url, { waitUntil: 'networkidle' });
    assert.equal(await rmPage.textContent('#stage-tier-label'), 'STATIC SCHEMATIC');
    const hiddenSections = await rmPage.evaluate(() =>
      Array.from(document.querySelectorAll('section')).filter(
        (s) => parseFloat(getComputedStyle(s).opacity) < 0.99
      ).length
    );
    assert.equal(hiddenSections, 0, 'Some sections stayed invisible under reduced motion');
    await rmCtx.close();

    // 4. Mobile Viewport Check (390x844)
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobPage = await mobCtx.newPage();
    const mobErrors = [];
    mobPage.on('pageerror', (e) => mobErrors.push(e.message));
    await mobPage.goto(url, { waitUntil: 'networkidle' });
    await mobPage.waitForTimeout(300);

    const overflowMob = await mobPage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    assert.equal(overflowMob, false, 'Mobile horizontal overflow detected');
    assert.equal(await mobPage.textContent('#stage-tier-label'), 'STATIC SCHEMATIC');
    const domBioVisible = await mobPage.locator('#bio-fallback-copy').isVisible();
    assert.equal(domBioVisible, true, 'Mobile DOM bio fallback should be visible below 768px');

    await mobPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'qa-mobile-top.png') });
    await mobPage.evaluate(() => {
      const work = document.getElementById('datapilot-wb');
      if (work) window.scrollTo(0, work.getBoundingClientRect().top + window.scrollY - 64);
    });
    await mobPage.waitForTimeout(250);
    await mobPage.screenshot({ path: path.join(SCREENSHOT_DIR, 'qa-mobile-cases.png') });

    assert.deepEqual(mobErrors, [], `Mobile errors: ${mobErrors.join('; ')}`);
    await mobCtx.close();

    // 5. Real Browser Forced Render Failure Check (verifies onError -> fallback restoration)
    const failCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const failPage = await failCtx.newPage();
    const failErrors = [];
    failPage.on('pageerror', (e) => failErrors.push(e.message));
    await failPage.addInitScript(() => {
      for (const Proto of [window.WebGL2RenderingContext?.prototype, window.WebGLRenderingContext?.prototype]) {
        if (!Proto) continue;
        const origDraw = Proto.drawArrays;
        const origInst = Proto.drawArraysInstanced;
        const origElem = Proto.drawElements;
        let draws = 0;
        const guard = (fn) => function (...args) {
          draws++;
          if (draws > 14) throw new Error('Forced WebGL draw failure');
          return fn.apply(this, args);
        };
        if (origDraw) Proto.drawArrays = guard(origDraw);
        if (origInst) Proto.drawArraysInstanced = guard(origInst);
        if (origElem) Proto.drawElements = guard(origElem);
      }
    });

    await failPage.goto(url, { waitUntil: 'networkidle' });
    await failPage.waitForTimeout(550);
    const canvasGone = (await failPage.locator('#gl-world canvas').count()) === 0;
    const posterRestored = await failPage.locator('#gl-world [data-webgl-fallback]').isVisible();
    assert.equal(canvasGone, true, 'Failed Manifold WebGL canvas was not removed');
    assert.equal(posterRestored, true, 'Poster fallback was not restored after forced WebGL failure');
    assert.ok(failErrors.length <= 4, `Error flood detected (${failErrors.length} uncaught errors)`);
    await failCtx.close();

    // 6. Real Browser WEBGL_lose_context Check (verifies webglcontextlost event -> full fallback)
    const lostCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const lostPage = await lostCtx.newPage();
    const lostErrors = [];
    lostPage.on('pageerror', (e) => lostErrors.push(e.message));
    await lostPage.goto(url, { waitUntil: 'networkidle' });
    await lostPage.waitForFunction(() => {
      const el = document.getElementById('stage-tier-label');
      return el && el.textContent === 'MANIFOLD LIVE';
    });
    const lostTriggered = await lostPage.evaluate(() => {
      const c = document.querySelector('#gl-world canvas');
      if (!c) return false;
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      const ext = gl?.getExtension('WEBGL_lose_context');
      if (ext) {
        ext.loseContext();
        return true;
      }
      c.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
      return true;
    });
    assert.equal(lostTriggered, true, 'Could not trigger WebGL context loss');
    await lostPage.waitForTimeout(200);
    assert.equal(
      await lostPage.locator('#gl-world canvas').count(),
      0,
      'Canvas was not removed on webglcontextlost'
    );
    assert.equal(
      await lostPage.locator('#gl-world [data-webgl-fallback]').isVisible(),
      true,
      'Poster fallback was not restored on webglcontextlost'
    );
    assert.deepEqual(lostErrors, [], `Unexpected errors on context loss: ${lostErrors.join('; ')}`);
    await lostCtx.close();

    // 7. Real Browser Pretext Canvas Wrap Sweep (768px narrowest active width + 320px forced-canvas stress check)
    // Use reducedMotion so orb snaps directly to all 25 exact clamped coordinates in [0.15..0.85] x [0.18..0.82]
    const bioCtx = await browser.newContext({ viewport: { width: 768, height: 900 }, reducedMotion: 'reduce' });
    const bioPage = await bioCtx.newPage();
    await bioPage.goto(url, { waitUntil: 'networkidle' });
    await bioPage.locator('#pretext-bio-canvas').scrollIntoViewIfNeeded();
    await bioPage.waitForFunction(() => Number(document.getElementById('pretext-bio-canvas')?.dataset.renderCount || '0') >= 1);

    const sweepCanvasGrid = async (box, label) => {
      for (let ix = 0; ix < 5; ix++) {
        for (let iy = 0; iy < 5; iy++) {
          const prevCount = await bioPage.evaluate(() =>
            Number(document.getElementById('pretext-bio-canvas')?.dataset.renderCount || '0')
          );
          await bioPage.mouse.move(
            box.x + box.width * (0.15 + (ix / 4) * 0.7),
            box.y + box.height * (0.18 + (iy / 4) * 0.64)
          );
          await bioPage.waitForFunction(
            (prev) => Number(document.getElementById('pretext-bio-canvas')?.dataset.renderCount || '0') > prev,
            prevCount
          );
          const overflow = await bioPage.getAttribute('#pretext-bio-canvas', 'data-overflow');
          assert.equal(overflow, '0', `Pretext text overflowed at ${label} grid (${ix}, ${iy})`);
        }
      }
    };

    const box768 = await bioPage.locator('#pretext-bio-canvas').boundingBox();
    assert.ok(box768 && box768.height >= 240, 'Bio canvas did not size cleanly at 768px');
    await sweepCanvasGrid(box768, '768px');

    // Stress-test real browser font wrapping even when canvas is forced to 320px width
    const prevCountBeforeResize = await bioPage.evaluate(() =>
      Number(document.getElementById('pretext-bio-canvas')?.dataset.renderCount || '0')
    );
    await bioPage.evaluate(() => {
      const c = document.getElementById('pretext-bio-canvas');
      if (c) {
        c.style.display = 'block';
        c.style.width = '320px';
      }
    });
    await bioPage.waitForFunction(
      (prev) => Number(document.getElementById('pretext-bio-canvas')?.dataset.renderCount || '0') > prev,
      prevCountBeforeResize
    );
    const box320 = await bioPage.locator('#pretext-bio-canvas').boundingBox();
    assert.ok(box320 && box320.height > box768.height, 'Expected 320px real font wrap to grow taller than 768px');
    await sweepCanvasGrid(box320, '320px');
    await bioCtx.close();

    console.log(
      JSON.stringify({
        status: 'PASS',
        cls: Number(cls.toFixed(4)),
        postLoadLongTasks: 0,
        screenshotsDir: SCREENSHOT_DIR,
      })
    );
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
