// Run with PLAYWRIGHT_MODULE pointing to an installed Playwright module if needed.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const output = process.env.CHARACTER_TEST_OUTPUT || path.join(root, 'tmp', 'character-checks');
fs.mkdirSync(output, { recursive: true });
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const filename = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!filename.startsWith(root + path.sep) || filename.includes(path.sep + '.git' + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.readFile(filename, (error, data) => {
    if (error) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(filename)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});
let browser;
const watchdog = setTimeout(() => { console.error('Browser checks timed out'); process.exit(124); }, 180000);
async function enter(page) {
  await page.waitForSelector('#characterPicker', { state: 'attached' });
  await page.locator('#waxSealOpenBtn').click();
  await page.keyboard.press('Enter');
  await page.locator('#characterToggle').waitFor({ state: 'visible' });
}
async function waitRole(page, id) {
  await page.waitForFunction(id => document.querySelector('#characterPicker').dataset.activeCharacter === id && !document.querySelector('#characterPicker').hasAttribute('aria-busy'), id);
  assert.equal(await page.locator(`[data-character="${id}"]`).getAttribute('aria-checked'), 'true');
}
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, ignoreHTTPSErrors: true });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await enter(page);
  for (const id of ['helmet', 'bee', 'orange', 'frog']) {
    await page.locator('#characterToggle').click();
    await page.locator(`[data-character="${id}"]`).click();
    await waitRole(page, id);
    assert.equal(await page.locator('.mood-btn').first().isDisabled(), id !== 'frog');
    await page.locator('#characterToggle').click();
    await page.screenshot({ path: path.join(output, `desktop-${id}.png`) });
    console.log('PASS desktop selection: ' + id);
  }
  const before = Number(await page.locator('#nailongCountBadge').innerText());
  await page.locator('#btnInstantDispense').click();
  await page.waitForFunction(before => Number(document.querySelector('#nailongCountBadge').textContent) > before, before);
  console.log('PASS existing dispense interaction');
  await page.locator('#characterToggle').click();
  await page.locator('[data-character="bee"]').click();
  await waitRole(page, 'bee');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitRole(page, 'bee');
  console.log('PASS saved selection after reload');
  await enter(page);
  await page.locator('#langToggleBtn').click();
  await page.waitForFunction(() => document.querySelector('#characterToggle').getAttribute('aria-label') === 'Choose character');
  await page.locator('#characterToggle').click();
  assert.equal(await page.locator('[data-character="bee"] span').innerText(), 'Headset Bee Cat');
  const keyboardCount = Number(await page.locator('#nailongCountBadge').innerText());
  await page.locator('[data-character="bee"]').focus();
  await page.keyboard.press('Space');
  assert.equal(Number(await page.locator('#nailongCountBadge').innerText()), keyboardCount, 'Picker keypress leaked into the stage');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#characterPanel').getAttribute('hidden'), '');
  console.log('PASS language and keyboard dismissal');
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, ignoreHTTPSErrors: true });
  const mp = await mobile.newPage();
  await mp.addInitScript(() => {
    window.polarRange = [0, 0];
    for (const api of [window.WebGLRenderingContext, window.WebGL2RenderingContext].filter(Boolean)) {
      const proto = api.prototype;
      const locations = new WeakSet();
      const get = proto.getUniformLocation;
      const set = proto.uniform1f;
      proto.getUniformLocation = function(program, name) {
        const loc = get.call(this, program, name);
        if (loc && name === 'uPolarBlend') locations.add(loc);
        return loc;
      };
      proto.uniform1f = function(loc, value) {
        if (locations.has(loc)) {
          window.polarRange[0] = Math.min(window.polarRange[0], value);
          window.polarRange[1] = Math.max(window.polarRange[1], value);
        }
        return set.call(this, loc, value);
      };
    }
  });
  mp.setDefaultTimeout(20000);
  mp.on('pageerror', error => errors.push(error.message));
  await mp.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await enter(mp);
  await mp.locator('#characterToggle').tap();
  await mp.locator('[data-character="orange"]').tap();
  await waitRole(mp, 'orange');
  const bounds = await mp.locator('#characterPanel').boundingBox();
  assert(bounds.x >= 0 && bounds.x + bounds.width <= 391, 'Picker overflows the phone screen');
  await mp.screenshot({ path: path.join(output, 'mobile-picker.png') });
  await mp.locator('#characterToggle').tap();
  await mp.screenshot({ path: path.join(output, 'mobile-orange.png') });
  console.log('PASS mobile touch selection and layout');
  const touch = await mobile.newCDPSession(mp);
  async function swipe(y1, y2) {
    const x = 6;
    assert(await mp.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('#canvasContainer'), { x, y: y1 }), 'Swipe must start on the scene');
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y1 }] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y2 }] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await swipe(207, 475);
  await mp.waitForFunction(() => window.polarRange[1] > 0.95);
  await mp.screenshot({ path: path.join(output, 'mobile-orange-top.png') });
  await mp.locator('#characterToggle').tap();
  await mp.locator('[data-character="bee"]').tap();
  await waitRole(mp, 'bee');
  await mp.locator('#characterToggle').tap();
  await swipe(270, 32);
  await mp.waitForFunction(() => window.polarRange[0] < -0.95);
  await mp.screenshot({ path: path.join(output, 'mobile-bee-bottom.png') });
  console.log('PASS touch drag reaches top and underside in renderer');
  await mobile.close();
  const failure = await browser.newContext({ viewport: { width: 1280, height: 900 }, ignoreHTTPSErrors: true });
  const fp = await failure.newPage();
  fp.setDefaultTimeout(20000);
  const broken = '**/assets/characters/orange/back.webp';
  await fp.route(broken, route => route.abort());
  await fp.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await enter(fp);
  await fp.locator('#characterToggle').click();
  await fp.locator('[data-character="orange"]').click();
  await fp.waitForFunction(() => document.querySelector('.character-status').dataset.error === 'true');
  assert.equal(await fp.locator('#characterPicker').getAttribute('data-active-character'), 'frog');
  await fp.unroute(broken);
  await fp.locator('[data-character="orange"]').click();
  await waitRole(fp, 'orange');
  console.log('PASS missing-image fallback and retry');
  await failure.close();
  assert.deepEqual(errors, [], 'Unexpected browser errors');
  fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify({ status: 'passed', errors, checks: 9, output }, null, 2));
  console.log('ALL CHECKS PASSED; screenshots: ' + output);
})().catch(error => { console.error(error.stack); process.exitCode = 1; }).finally(async () => {
  clearTimeout(watchdog);
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
});
