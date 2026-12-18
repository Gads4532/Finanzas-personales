// node --test tests/guest.test.cjs
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { chromium } = require('playwright');

const html = readFileSync(__dirname + '/../index.html', 'utf8');
const user = { id: '00000000-0000-4000-8000-000000000003', email: 'prueba@example.org' };
const wallet = (id, nombre, moneda, inicial) => ({ id, nombre, moneda, inicial });
const expense = (id, cuenta) => ({ id, cuenta, tipo: 'gasto', monto: 3, fecha: '2026-01-02', categoria: 'comida' });
const guest = { perfil: { nombre: 'Prueba' }, cuentas: [wallet('local', 'Banco', 'USD', 15)], movs: [expense('a', 'local')] };
const ids = data => data.movs.map(m => m.id).sort();
let browser;
before(async () => {
  const executablePath = process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
  browser = await chromium.launch({ executablePath });
});
after(() => browser?.close());

async function openGuest(t, { local = guest, cloud, signup = false, loseReply = false } = {}) {
  const context = await browser.newContext({
    serviceWorkers: 'block', isMobile: true, hasTouch: true, viewport: { width: 360, height: 740 }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = [], writes = [];
  let row = cloud && { user_id: user.id, data: cloud, updated_at: '2026-01-01T00:00:00Z' };
  page.on('pageerror', e => errors.push(e.message));
  t.after(async () => { await context.close(); assert.deepEqual(errors, []); });
  await page.addInitScript(seed => {
    if (!localStorage.getItem('seeded')) {
      localStorage.setItem('seeded', '1');
      localStorage.setItem('finanzas-v1', JSON.stringify(seed));
    }
  }, local);
  // Todo queda interceptado, incluidas las tasas. Esta cuenta solo existe en memoria.
  await context.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url()), method = req.method();
    const reply = json => route.fulfill({ json });
    if (url.href === 'http://billuyo.test/') return route.fulfill({ contentType: 'text/html', body: html });
    if (url.pathname === '/auth/v1/signup') return reply({ user });
    if (url.pathname === '/auth/v1/token') return reply({ user, access_token: 'prueba' });
    if (url.pathname === '/auth/v1/logout' || url.pathname === '/rest/v1/plus') return reply([]);
    if (url.pathname !== '/rest/v1/finanzas') return route.abort();
    if (req.headers().authorization !== 'Bearer prueba') errors.push('Falta la sesión del destinatario');
    if (method !== 'POST' && url.searchParams.get('user_id') !== 'eq.' + user.id) errors.push('Falta el filtro por usuario');
    if (method === 'GET') return reply(row ? [row] : []);
    if (method === 'POST' && req.postDataJSON().user_id !== user.id) errors.push('Usuario incorrecto');
    writes.push(method);
    if (method === 'PATCH' && url.searchParams.get('updated_at') !== 'eq.' + row?.updated_at) return reply([]);
    row = { ...row, ...req.postDataJSON() };
    if (loseReply && writes.length === 1) return route.abort('internetdisconnected');
    return reply([row]);
  });
  await page.goto('http://billuyo.test/');
  await page.click('#guest-sync');
  if (signup) await page.click('#a-switch');
  await page.fill('#a-email', user.email);
  await page.fill('#a-pass', 'pruebas');
  await page.click('#a-go');
  if (signup) await page.locator('#a-msg').filter({ hasText: /correo/i }).waitFor();
  else await page.locator('#link-preview').waitFor();
  assert.deepEqual(writes, [], 'No debe subir los movimientos sin autorización');
  const updateCloud = data => { row = { ...row, data, updated_at: '2026-01-02T00:00:00Z' }; };
  return { page, writes, data: () => row.data, updateCloud };
}

for (const signup of [false, true]) {
  test(signup ? 'el registro pendiente de confirmar el correo mantiene la copia local' : 'cancelar el enlace conserva los datos locales', async t => {
    const { page, writes } = await openGuest(t, { signup });
    if (!signup) await page.click('#link-cancel');
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('#guest-sync').waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('finanzas-auth')), null);
    assert.deepEqual(await page.evaluate(() => state.movs), guest.movs);
    assert.deepEqual(writes, []);
  });
}

test('una cuenta vacía recibe la copia una sola vez y sincroniza los cambios tras reabrir', async t => {
  const { page, writes, data } = await openGuest(t);
  await page.click('#link-confirm');
  await page.locator('#sync[data-state="ok"]').waitFor();
  assert.deepEqual(writes, ['POST']);
  assert.deepEqual(ids(data()), ['a']);
  await page.reload();
  await page.locator('#sync[data-state="ok"]').waitFor();
  assert.deepEqual(writes, ['POST']);
  await page.evaluate(m => addMov(m), expense('b', 'local'));
  await page.locator('#sync[data-state="ok"]').waitFor();
  assert.deepEqual(writes, ['POST', 'PATCH']);
  assert.deepEqual(ids(data()), ['a', 'b']);
});

test('si se pierde la respuesta, al reconectar comprueba el envío antes de repetirlo', async t => {
  const { page, writes, data } = await openGuest(t, { loseReply: true });
  await page.click('#link-confirm');
  await page.locator('#link-status').filter({ hasText: /automáticamente/ }).waitFor();
  await page.evaluate(() => dispatchEvent(new Event('online')));
  await page.locator('#sync[data-state="ok"]').waitFor();
  assert.deepEqual(writes, ['POST']);
  assert.deepEqual(ids(data()), ['a']);
});

test('si cambia el saldo durante la revisión, actualiza el resumen y conserva el gasto nuevo', async t => {
  const cloud = { ...guest, movs: [expense('b', 'local')] };
  const { page, writes, data, updateCloud } = await openGuest(t, { cloud });
  assert.equal(await page.innerText('#link-summary .row b'), '$9,00');
  updateCloud({ ...cloud, movs: [...cloud.movs, expense('c', 'local')] });
  await page.click('#link-confirm');
  await page.locator('#link-preview').filter({ hasText: /La cuenta cambió/ }).waitFor();
  assert.equal(await page.innerText('#link-summary .row b'), '$6,00');
  assert.deepEqual(ids(data()), ['b', 'c']);
  await page.click('#link-confirm');
  await page.locator('#sync[data-state="ok"]').waitFor();
  assert.deepEqual(writes, ['PATCH', 'PATCH']);
  assert.deepEqual(ids(data()), ['a', 'b', 'c']);
});

test('las versiones distintas del mismo movimiento se guardan para revisar sin sumar ambas', async t => {
  const cloud = { ...guest, movs: [{ ...expense('a', 'local'), monto: 7 }] };
  const { page, writes, data } = await openGuest(t, { cloud });
  assert.equal(await page.innerText('#link-summary .row b'), '$8,00');
  await page.click('#link-confirm');
  await page.locator('#sync[data-state="review"]').waitFor();
  assert.deepEqual(writes, []);
  assert.equal(data().movs[0].monto, 7);
  assert.equal(await page.evaluate(() => recoverable(auth.uid)[0].mov.monto), 3);
});

test('se pueden mantener separadas dos cuentas distintas con el mismo nombre', async t => {
  const cloud = { cuentas: [wallet('usd', 'Banco', 'USD', 80)], movs: [expense('b', 'usd')] };
  const { page, data } = await openGuest(t, { cloud });
  assert.equal(await page.innerText('#link-summary .row b'), '$74,00');
  await page.selectOption('#link-0', { value: '' });
  assert.deepEqual(await page.locator('#link-summary .row b').allTextContents(), ['$77,00', '$12,00']);
  await page.click('#link-confirm');
  await page.locator('#sync[data-state="ok"]').waitFor();
  assert.equal(data().cuentas.length, 2);
  assert.deepEqual(data().movs.map(m => m.cuenta), ['usd', 'local']);
});

test('combina cuentas por nombre y moneda sin duplicar saldos ni romper transferencias o metas', async t => {
  const cloud = {
    cuentas: [wallet('usd', 'Banco', 'USD', 80), wallet('cash', 'Caja', 'USD', 20)],
    movs: [expense('comun', 'usd'), expense('nube', 'usd')]
  };
  const local = {
    ...guest,
    cuentas: [...guest.cuentas, wallet('otra', 'Caja', 'USD', 2), wallet('ves', 'Banco', 'VES', 70)],
    movs: [...guest.movs, expense('comun', 'local'), expense('bs', 'ves'),
      { ...expense('t', 'local'), tipo: 'transfer', destino: 'otra', montoDestino: 3 },
      { ...expense('m', 'local'), tipo: 'meta', meta: 'meta' }],
    metas: [{ id: 'meta', nombre: 'Viaje', objetivo: 100 }],
    programados: [{ ...expense('p', 'local'), nombre: 'Agua', frecuencia: 'mensual', proximo: '2099-01-01' }]
  };
  const { page, writes, data } = await openGuest(t, { local, cloud });
  const balances = ['$65,00', '$23,00', 'Bs 67,00'];
  assert.deepEqual(await page.locator('#link-summary .row b').allTextContents(), balances);
  assert.ok(await page.locator('#msg-dialog').evaluate(el => el.scrollWidth <= el.clientWidth),
    'El resumen debe caber en una pantalla móvil sin desplazamiento horizontal');
  await page.click('#link-confirm');
  await page.locator('#sync[data-state="ok"]').waitFor();
  assert.deepEqual(await page.locator('.acc b').allTextContents(), balances);
  const { cuentas, movs, metas, programados } = data();
  const byId = id => movs.find(m => m.id === id);
  assert.deepEqual(writes, ['PATCH']);
  assert.deepEqual(ids(data()), ['a', 'bs', 'comun', 'm', 'nube', 't']);
  assert.equal(cuentas.length, 3);
  assert.equal(cuentas.find(c => c.id === 'usd').inicial, 80);
  assert.equal(cuentas.find(c => c.id === byId('bs').cuenta).moneda, 'VES');
  assert.deepEqual([byId('t').cuenta, byId('t').destino], ['usd', 'cash']);
  assert.equal(byId('m').meta, metas[0].id);
  assert.equal(programados[0].cuenta, 'usd');
});
