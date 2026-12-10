import '@angular/compiler';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
import { fullDemoFixture, queryFixture } from './full-demo.fixture.mjs';
import { DataType } from '../dist/ecs-primeng-table/fesm2022/eternalcodestudio-primeng-table.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = resolve('dist/ECSPrimengTable/browser');
const server = createServer(async (req, res) => {
  const path = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
  if (!path.startsWith(root)) { res.writeHead(403).end(); return; }
  const mime = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html', '.woff2': 'font/woff2' };
  try { const data = await readFile(path); res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream'); res.end(data); }
  catch { res.setHeader('Content-Type', 'text/html'); res.end(await readFile(resolve(root, 'index.html'))); }
});
await new Promise(resolve => server.listen(0, 'localhost', resolve));
const browser = await chromium.launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [], queries = [], actions = [];
  page.on('pageerror', error => errors.push(error.message));
  const fixture = fullDemoFixture(DataType);
  fixture.data = Array.from({ length: 30 }, (_, i) => ({
    ...fixture.data[i % 12], username: `Person ${String(i + 1).padStart(2, '0')}`,
    rowID: `00000000-0000-0000-0000-${String(i + 1).padStart(12, '0')}`
  }));
  let failAction = false;
  await page.route('**/Test/**', async route => {
    const url = route.request().url();
    let data = [];
    if (url.includes('GetEmploymentStatus')) data = fixture.statuses;
    if (url.includes('GetTableConfiguration')) data = {
      columnsInfo: fixture.columnsInfo, allowedItemsPerPage: [10, 25], maxViews: 5,
      dateFormat: 'yyyy-MM-dd', dateTimezone: '+00:00', dateCulture: 'en-US', exportDateFormat: 'yyyy-MM-dd'
    };
    if (url.includes('GetTableData')) {
      const request = route.request().postDataJSON(); queries.push(request);
      data = queryFixture(fixture.data, request);
    }
    if (url.includes('RowContextMenu')) {
      assert.equal(route.request().method(), 'POST');
      const request = route.request().postDataJSON(); actions.push(request);
      if (failAction) {
        await route.fulfill({ status: 409, json: { title: 'The row state no longer allows the action.' } });
        return;
      }
      const row = fixture.data.find(row => row.rowID === request.rowID);
      assert.ok(row, 'Action must target the clicked row.');
      if (request.value === 1) row.payedTaxes = true;
      if (request.value === 2) row.payedTaxes = false;
      if (request.value === 3) row.canBeDeleted = !row.canBeDeleted;
      await route.fulfill({ status: 204 });
      return;
    }
    await route.fulfill({ json: data });
  });
  await page.goto('http://localhost:' + server.address().port + '/home');
  await page.locator('select').selectOption('en');
  const rows = page.locator('.p-datatable-tbody > tr');
  await rows.first().waitFor();
  assert.equal(await page.getByRole('button', { name: 'Row actions', exact: true }).count(), 0,
    'Desktop must not display kebab triggers.');
  assert.equal(await rows.first().locator('ecs-table-button').count(), 2, 'Desktop must retain normal row buttons.');
  assert.equal(await page.locator('th#payedTaxes-header').count(), 0, 'Condition column should remain hidden.');
  assert.ok(queries.at(-1).columns.includes('payedTaxes'));
  await page.locator('th#username-header .p-datatable-column-filter-button').click();
  await page.getByRole('dialog').getByRole('textbox').fill('Person');
  const filtered = page.waitForRequest(request => request.url().includes('GetTableData'));
  await page.getByRole('button', { name: 'Apply', exact: true }).click(); await filtered;
  const sorted = page.waitForRequest(request => request.url().includes('GetTableData'));
  await page.locator('th#age-header p-sorticon').click(); await sorted;
  const paged = page.waitForRequest(request => request.url().includes('GetTableData'));
  await page.locator('.p-paginator-next').click(); await paged;
  await page.waitForFunction(() => document.querySelector('.p-paginator-page.p-paginator-page-selected')?.textContent?.trim() === '2');
  const before = structuredClone(queries.at(-1));
  assert.equal(before.page, 1);
  assert.ok(before.sort?.length);
  assert.equal(before.filter.username[0].value, 'Person');
  const username = (await rows.first().locator('ecs-table-cell').first().innerText()).trim();
  const target = fixture.data.find(row => row.username === username);
  assert.ok(target);
  await rows.first().locator('ecs-table-cell').first().click({ button: 'right' });
  const paid = page.getByRole('menuitem', { name: 'Mark taxes as paid', exact: true });
  const unpaid = page.getByRole('menuitem', { name: 'Mark taxes as unpaid', exact: true });
  await paid.waitFor();
  assert.equal(await paid.getAttribute('aria-disabled') === 'true', target.payedTaxes);
  assert.equal(await unpaid.getAttribute('aria-disabled') === 'true', !target.payedTaxes);
  assert.equal(await paid.locator('.pi-check').count(), 1);
  assert.equal(await paid.locator('.p-contextmenu-item-label').evaluate(el => getComputedStyle(el).color), 'rgb(21, 128, 61)');
  assert.equal(await unpaid.locator('.p-contextmenu-item-label').evaluate(el => getComputedStyle(el).color), 'rgb(220, 38, 38)');
  const value = target.payedTaxes ? 2 : 1;
  const refreshed = page.waitForRequest(request => request.url().includes('GetTableData'));
  await (value === 1 ? paid : unpaid).click(); await refreshed;
  assert.deepEqual(actions.at(-1), { rowID: target.rowID, value });
  assert.deepEqual(queries.at(-1), before, 'Mutation refresh must preserve the complete query.');
  await rows.first().locator('ecs-table-cell').first().click({ button: 'right' });
  await paid.waitFor();
  assert.equal(await paid.getAttribute('aria-disabled') === 'true', target.payedTaxes);
  await page.keyboard.press('Escape');
  await page.locator('.p-contextmenu').waitFor({ state: 'hidden' });

  await page.setViewportSize({ width: 900, height: 1000 });
  const trigger = rows.first().getByRole('button', { name: 'Row actions', exact: true });
  await trigger.focus(); await page.keyboard.press('Enter');
  await paid.waitFor();
  assert.equal(await paid.locator('.p-menu-item-label').evaluate(el => getComputedStyle(el).color), 'rgb(21, 128, 61)');
  failAction = true;
  const queryCount = queries.length;
  await page.getByRole('menuitem', { name: 'Toggle delete permission', exact: true }).click();
  await page.getByText('Row action error', { exact: true }).waitFor();
  assert.equal(queries.length, queryCount, 'HTTP errors must not cause a success refresh.');
  assert.equal(actions.at(-1).value, 3);

  await page.setViewportSize({ width: 390, height: 844 });
  await rows.first().getByRole('button', { name: 'Row actions', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Edit record', exact: true }).waitFor();
  await paid.waitFor();
  assert.equal(await unpaid.locator('.p-menu-item-label').evaluate(el => getComputedStyle(el).color), 'rgb(220, 38, 38)');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1600, height: 1000 });
  assert.equal(await page.getByRole('button', { name: 'Row actions', exact: true }).count(), 0);
  assert.deepEqual(errors, []);
  console.log('Context menu browser: desktop without kebab, right-click, tablet/mobile keyboard menus, conditions, styles, HTTP errors and query preservation passed.');
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
