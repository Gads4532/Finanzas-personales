// Desde la raíz, con Node 22+, Playwright y Chromium: node --test tests/sync.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { setTimeout: sleep } = require('node:timers/promises');
const { chromium } = require('playwright');

const html = readFileSync(__dirname + '/../index.html', 'utf8');
const uid = '00000000-0000-4000-8000-000000000001';
const seed = { perfil: { nombre: 'Prueba' }, cuentas: [{ id: 'c', nombre: 'Banco', moneda: 'USD', inicial: 0 }], movs: [] };
const ids = data => data.movs.map(m => m.id).sort().join(',');
const add = (page, id) => page.evaluate(id => {
  addMov({ id, cuenta: 'c', monto: 7, tipo: 'gasto', categoria: 'comida', nota: id, fecha: today() });
}, id);
const pull = page => page.evaluate(() => window.dispatchEvent(new Event('focus')));
async function until(check, reason) {
  for (let n = 0; n < 180; n++) { if (await check()) return; await sleep(30); }
  assert.fail(reason);
}

test('dos dispositivos conservan los movimientos ante conflictos, borrados y cortes de red', async t => {
  const executablePath = process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  let row = { user_id: uid, data: seed, updated_at: '2025-01-01T00:00:00.000+00:00' };
  let writes = 0, conflicts = 0, hold;
  const errors = [];
  function pauseNext(method) {
    const gate = { method, entered: false, ...Promise.withResolvers() };
    hold = gate;
    return gate;
  }
  async function device() {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(({ uid, seed }) => {
      if (!localStorage.getItem('finanzas-auth')) {
        localStorage.setItem('finanzas-auth', JSON.stringify({ uid, access_token: 'simulacion', expires_at: Date.now() + 3600000 }));
        localStorage.setItem('finanzas-v1', JSON.stringify(seed));
      }
      Object.defineProperty(navigator, 'onLine', { get: () => !localStorage.getItem('offline') });
    }, { uid, seed });
    // Se intercepta todo, incluso las tasas y los recursos estáticos. Nunca se llama al servidor real.
    await context.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url()), method = req.method();
      if (url.href === 'http://billuyo.test/') return route.fulfill({ contentType: 'text/html', body: html });
      if (page.offline) return route.abort('internetdisconnected');
      if (url.hostname === 've.dolarapi.com') return route.fulfill({ json: { promedio: 123 } });
      if (url.hostname === 'criptoya.com') return route.fulfill({ json: { ask: 130 } });
      if (url.pathname === '/rest/v1/plus') return route.fulfill({ json: [] });
      if (url.pathname !== '/rest/v1/finanzas') return route.abort();
      const snapshot = row;
      if (hold?.method === method) {
        const gate = hold;
        hold = null;
        gate.entered = true;
        await gate.promise;
      }
      if (url.searchParams.get('user_id') !== 'eq.' + uid) errors.push('Falta el filtro por cuenta');
      if (method === 'GET') return route.fulfill({ json: [snapshot] });
      writes++;
      if (method !== 'PATCH') return route.fulfill({ status: 409, json: { code: '23505' } });
      if (url.searchParams.get('updated_at') !== 'eq.' + row.updated_at) {
        conflicts++;
        return route.fulfill({ json: [] });
      }
      row = { ...row, ...req.postDataJSON() };
      return route.fulfill({ json: [row] });
    });
    await page.goto('http://billuyo.test/', { waitUntil: 'networkidle' });
    await page.evaluate(() => fetchRate());
    assert.equal(await page.evaluate(() => state.tasa.bcv), 123);
    return page;
  }
  const [web, app] = await Promise.all([device(), device()]);
  const cloud = expected => until(() => ids(row.data) === expected, 'Nube: se esperaba ' + expected + ', hay ' + ids(row.data));
  async function sync(page, expected) {
    await pull(page);
    await until(async () => ids(await page.evaluate(() => state)) === expected, 'Dispositivo: se esperaba ' + expected);
  }

  assert.equal(writes, 0, 'Las tasas automáticas no deben escribir datos de la cuenta');
  const delayed = pauseNext('PATCH');
  await add(web, 'a');
  await until(() => delayed.entered, 'Falta la escritura condicional');
  await add(app, 'b');
  await cloud('b');
  delayed.resolve();
  await cloud('a,b');
  assert.ok(conflicts > 0, 'Se debe reproducir el conflicto de versión');
  await sync(web, 'a,b');
  await sync(app, 'a,b');

  await web.evaluate(() => removeMov('a'));
  await cloud('b');
  await sync(app, 'b');

  app.offline = true;
  await app.evaluate(() => { localStorage.setItem('offline', '1'); dispatchEvent(new Event('offline')); });
  await add(app, 'c');
  await app.reload();
  assert.equal(ids(await app.evaluate(() => state)), 'b,c');
  await add(web, 'd');
  await cloud('b,d');
  app.offline = false;
  await app.evaluate(() => { localStorage.removeItem('offline'); dispatchEvent(new Event('online')); });
  await cloud('b,c,d');
  await sync(web, 'b,c,d');

  const stale = pauseNext('GET');
  await pull(web);
  await until(() => stale.entered, 'Falta la lectura al volver a la app');
  await add(web, 'e');
  stale.resolve();
  await cloud('b,c,d,e');
  await sync(app, 'b,c,d,e');
  await sync(web, 'b,c,d,e');
  assert.deepEqual(errors, []);
});

test('una sesión vencida no transfiere el saldo a otra cuenta y permite recuperar la copia original', async t => {
  const executablePath = process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  const other = '00000000-0000-4000-8000-000000000002';
  const errors = [], writes = [];
  let activeUser = other;
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(({ uid, seed }) => {
    localStorage.setItem('finanzas-auth', JSON.stringify({ uid, access_token: 'vencida', expires_at: 1 }));
    localStorage.setItem('finanzas-v1', JSON.stringify({ ...seed,
      movs: [{ id: 'm', fecha: '2026-01-02', tipo: 'gasto', monto: 7, categoria: 'comida', cuenta: 'c' }] }));
  }, { uid, seed });
  await context.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.href === 'http://billuyo.test/') return route.fulfill({ contentType: 'text/html', body: html });
    if (url.pathname === '/auth/v1/token') {
      if (url.searchParams.get('grant_type') === 'refresh_token') return route.fulfill({ status: 400, json: { msg: 'Expired' } });
      return route.fulfill({ json: { user: { id: activeUser }, access_token: 'simulada' } });
    }
    if (url.pathname === '/auth/v1/logout' || url.pathname === '/rest/v1/plus') return route.fulfill({ json: [] });
    if (url.pathname !== '/rest/v1/finanzas') return route.abort();
    if (req.method() !== 'GET') writes.push(req.postDataJSON());
    return route.fulfill({ json: [] });
  });
  const login = async () => {
    await page.evaluate(() => { document.querySelector('#form-dialog').close(); accountForm(); });
    await page.fill('#a-email', 'persona@example.org');
    await page.fill('#a-pass', 'pruebas');
    await page.click('#a-go');
    await until(async () => await page.evaluate(() => !!auth), 'No entró a la cuenta de prueba');
  };
  await page.goto('http://billuyo.test/', { waitUntil: 'networkidle' });
  assert.equal(await page.evaluate(() => auth), null);
  await login();
  await page.waitForLoadState('networkidle');
  assert.equal(ids(await page.evaluate(() => state)), '');
  assert.equal(writes.length, 0);
  await page.evaluate(() => signOut());
  activeUser = uid;
  await login();
  await until(() => writes.length > 0, 'No se recuperó la copia de la cuenta original');
  assert.equal(writes[0].user_id, uid);
  assert.equal(ids(writes[0].data), 'm');
  assert.deepEqual(errors, []);
});
