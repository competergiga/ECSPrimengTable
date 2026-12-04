// Run after building the library and the demo in development mode.
// Requires Playwright (or PLAYWRIGHT_MODULE pointing to its installed module).
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = resolve('dist/ECSPrimengTable/browser');
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const path = resolve(root, '.' + pathname);
  if (!path.startsWith(root)) { res.writeHead(403).end(); return; }
  const mime = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html', '.woff2': 'font/woff2' };
  try { const data = await readFile(path); res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream'); res.end(data); }
  catch { res.setHeader('Content-Type', 'text/html'); res.end(await readFile(resolve(root, 'index.html'))); }
});
await new Promise(resolve => server.listen(0, 'localhost', resolve));
const browser = await chromium.launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
try {
 const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
 const errors = []; page.on('pageerror', error => errors.push(error.message));
 const fields = [
   { field: 'username', header: 'Username', canBeHidden: false },
   { field: 'age', header: 'Age', canBeHidden: true, visibleOnlyIn: [1, 2] },
   { field: 'email', header: 'Email', canBeHidden: true, visibleOnlyIn: [2] }
 ];
 const columnsInfo = fields.map(c => ({ dataType: 0, dataAlignHorizontal: 0, dataAlignVertical: 1,
   frozenColumnAlign: 0, cellOverflowBehaviour: 0, initialWidth: 120, canBeSorted: true,
   canBeFiltered: true, canBeGlobalFiltered: true, canBeResized: true, canBeReordered: true, ...c }));
 let savedViews = [];
 const queries = [];
 await page.route('**/Test/**', async route => {
   const url = route.request().url();
   let data = [];
   if (url.includes('GetViews')) data = savedViews;
   if (url.includes('SaveViews')) savedViews = route.request().postDataJSON().views;
   if (url.includes('GetTableConfiguration')) data = { columnsInfo, allowedItemsPerPage: [10, 25], maxViews: 5, dateFormat: 'yyyy-MM-dd', dateTimezone: '+00:00', dateCulture: 'en-US', exportDateFormat: 'yyyy-MM-dd' };
   if (url.includes('GetTableData')) {
    queries.push(route.request().postDataJSON());
    data = { page: queries.at(-1).page, totalRecords: 2, totalRecordsNotFiltered: 2, data: [
     { rowID: '1', username: 'Ana', age: 32, email: 'ana@example.test', canBeDeleted: false },
     { rowID: '2', username: 'Luis', age: 41, email: 'luis@example.test', canBeDeleted: true }
   ] };
   }
   await route.fulfill({ json: data });
 });
 await page.goto('http://localhost:' + server.address().port + '/home');
 await page.locator('select').selectOption('en');
 const hamburger = page.getByRole('button', { name: 'Table actions', exact: true });
 await hamburger.waitFor();
 await page.getByRole('button', { name: 'Row actions', exact: true }).first().waitFor();
 assert.equal(await page.locator('th#age-header').count(), 0);
 assert.equal(await page.locator('th#email-header').count(), 0);
 assert.equal(await page.locator('ecs-table-button button').filter({ hasText: 'CREATE' }).count(), 0);
 await hamburger.click();
 await page.getByRole('menuitem', { name: 'Modify columns', exact: true }).waitFor();
 await page.screenshot({ path: resolve(process.env.TEMP || '.', 'ecs-responsive-mobile.png'), fullPage: true, animations: 'disabled' });
 const bounds = await page.locator('.ecs-responsive-menu:visible').boundingBox();
 assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 391, 'Header menu clips viewport');
 await page.keyboard.press('Escape');
 await page.getByRole('button', { name: 'Row actions', exact: true }).first().click();
 const disabledDelete = page.getByRole('menuitem', { name: 'Delete record', exact: true });
 assert.equal(await disabledDelete.getAttribute('aria-disabled'), 'true');
 await page.keyboard.press('Escape');
 await page.getByRole('button', { name: 'Row actions', exact: true }).nth(1).click();
 await page.getByRole('menuitem', { name: 'Edit record', exact: true }).click();
 await page.waitForURL('**/home/2/edit');
 await page.getByRole('link', { name: 'Back to people list' }).click();
 await hamburger.waitFor();
 await page.setViewportSize({ width: 900, height: 1000 });
 await page.locator('th#age-header').waitFor();
 assert.equal(await page.locator('th#email-header').count(), 0);
 await hamburger.waitFor();
 await page.setViewportSize({ width: 1400, height: 1000 });
 await page.locator('ecs-table-button button').filter({ hasText: 'CREATE' }).waitFor();
 await page.locator('th#email-header').waitFor();
 assert.equal(await hamburger.count(), 0);
 assert.equal(await page.getByRole('button', { name: 'Row actions', exact: true }).count(), 0);
 const usernameFilter = page.locator('th#username-header .p-datatable-column-filter-button');
 const activeUsernameIcon = usernameFilter.locator('.pi-filter-fill.ecs-column-filter-active');
 assert.equal(await usernameFilter.locator('.pi-filter').count(), 1);
 await usernameFilter.click();
 await page.getByRole('dialog').getByRole('textbox').fill('Ana');
 await page.getByRole('button', { name: 'Apply', exact: true }).click();
 await activeUsernameIcon.waitFor();
 const colors = await usernameFilter.evaluate(button => ({
   active: getComputedStyle(button.querySelector('i')).color,
   inactive: getComputedStyle(button).color
 }));
 assert.notEqual(colors.active, colors.inactive, 'Active filter must use a distinct theme color');
 await usernameFilter.click();
 await page.getByRole('button', { name: 'Clear', exact: true }).click();
 await activeUsernameIcon.waitFor({ state: 'hidden' });
 assert.equal(await usernameFilter.locator('.pi-filter').count(), 1);

 const selectorFilter = page.locator('th#rowSelector-header .p-datatable-column-filter-button');
 await selectorFilter.click();
 const selectorCheckbox = page.getByRole('dialog').getByRole('checkbox');
 await selectorCheckbox.click();
 await selectorCheckbox.click();
 await page.getByRole('button', { name: 'Apply', exact: true }).click();
 await selectorFilter.locator('.pi-filter-fill.ecs-column-filter-active').waitFor();
 await selectorFilter.click();
 await page.getByRole('button', { name: 'Clear', exact: true }).click();
 await selectorFilter.locator('.pi-filter-fill').waitFor({ state: 'hidden' });
 await page.keyboard.press('Escape');

 const viewButton = page.locator('.viewButton button');
 async function assertViewButtonHeights() {
  const bounds = await page.locator('.ecs-views-button-group button').evaluateAll(buttons =>
   buttons.map(button => ({ height: button.getBoundingClientRect().height, top: button.getBoundingClientRect().top })));
  assert.equal(bounds.length, 2);
  assert.deepEqual(bounds[0], bounds[1], 'View selection and refresh buttons must have identical heights and alignment');
 }
 await assertViewButtonHeights();
 assert.equal(await viewButton.locator('.ecs-view-scope-icon').count(), 0);
 await viewButton.click();
 await page.getByRole('button', { name: /New view$/ }).click();
 const viewEditor = page.getByRole('dialog').filter({ has: page.locator('#newtableviewname') });
 const viewAlias = 'Filters only with a long name';
 await viewEditor.getByRole('textbox').fill(viewAlias);
 await viewEditor.getByRole('checkbox', { name: 'Save columns', exact: true }).uncheck();
 await viewEditor.getByRole('checkbox', { name: 'Save filters', exact: true }).uncheck();
 await viewEditor.getByRole('button', { name: 'Create', exact: true, disabled: true }).waitFor();
 await viewEditor.getByRole('alert').waitFor();
 await viewEditor.getByRole('checkbox', { name: 'Save filters', exact: true }).check();
 const created = page.waitForRequest(request => request.url().includes('SaveViews'));
 await viewEditor.getByRole('button', { name: 'Create', exact: true }).click();
 let viewData = JSON.parse((await created).postDataJSON().views[0].viewData);
 assert.equal(viewData.saveColumns, false);
 assert.equal(viewData.saveFilters, true);
 assert.equal('columnsShown' in viewData, false);
 await viewButton.getByRole('img', { name: 'Does not apply columns', exact: true }).waitFor();
 await viewButton.getByRole('img', { name: 'Applies filters', exact: true }).waitFor();
 assert.equal(await viewButton.locator('.ecs-view-scope-icon').count(), 2, 'Scope icons are shown by default with a selected view');
 assert.equal(await viewButton.locator('.ecs-view-scope-inactive').count(), 1);
 await assertViewButtonHeights();
 const labelBounds = await viewButton.locator('.p-button-label').evaluate(label => ({
   width: label.clientWidth, contentWidth: label.scrollWidth
 }));
 assert.ok(labelBounds.contentWidth > labelBounds.width, 'A long alias must truncate without hiding the scope icons');
 await viewButton.hover();
 await page.getByRole('tooltip').waitFor();
 assert.equal(await page.getByRole('tooltip').innerText(), viewAlias);
 await page.mouse.move(0, 0);
 await page.getByRole('tooltip').waitFor({ state: 'hidden' });
 await page.locator('.viewButton button').click();
 const savedViewRow = page.locator('ecs-views-management tr').filter({ hasText: viewAlias });
 await savedViewRow.getByRole('checkbox', { name: 'Save filters', exact: true, disabled: true }).waitFor();
 const sectionsChanged = page.waitForRequest(request => request.url().includes('SaveViews'));
 await savedViewRow.getByRole('checkbox', { name: 'Save columns', exact: true }).check();
 viewData = JSON.parse((await sectionsChanged).postDataJSON().views[0].viewData);
 assert.equal(viewData.saveColumns, true);
 assert.equal(viewData.saveFilters, true);
 assert.ok(viewData.columnsShown.length > 0);
 await viewButton.locator('.pi-table:not(.ecs-view-scope-inactive)').waitFor();
 await savedViewRow.getByRole('checkbox', { name: 'Save filters', exact: true }).uncheck();
 await savedViewRow.getByRole('checkbox', { name: 'Save columns', exact: true, disabled: true }).waitFor();
 await page.locator('ecs-views-management .p-dialog-close-button').click();
 await viewButton.getByRole('img', { name: 'Applies columns', exact: true }).waitFor();
 await viewButton.getByRole('img', { name: 'Does not apply filters', exact: true }).waitFor();

 await usernameFilter.click();
 await page.getByRole('dialog').getByRole('textbox').fill('Ana');
 await page.getByRole('button', { name: 'Apply', exact: true }).click();
 await activeUsernameIcon.waitFor();
 const queryBeforeColumnsView = structuredClone(queries.at(-1));
 const columnsRestored = page.waitForRequest(request => request.url().includes('GetTableData'));
 await page.locator('p-buttongroup button').nth(1).click();
 assert.deepEqual((await columnsRestored).postDataJSON(), queryBeforeColumnsView,
   'Restoring columns must preserve the current query');
 await activeUsernameIcon.waitFor();

 await page.locator('.viewButton button').click();
 await page.getByRole('button', { name: /New view$/ }).click();
 await viewEditor.getByRole('textbox').fill('Saved filters');
 await viewEditor.getByRole('checkbox', { name: 'Save columns', exact: true }).uncheck();
 await viewEditor.getByRole('button', { name: 'Create', exact: true }).click();
 await page.locator('button').filter({ has: page.locator('.pi-pen-to-square') }).click();
 const columnDialog = page.getByRole('dialog');
 await columnDialog.getByRole('row').filter({ hasText: 'Email' }).getByRole('checkbox').uncheck();
 await columnDialog.getByRole('button', { name: 'Save changes', exact: true }).click();
 await page.locator('th#email-header').waitFor({ state: 'hidden' });
 await usernameFilter.click();
 await page.getByRole('button', { name: 'Clear', exact: true }).click();
 await activeUsernameIcon.waitFor({ state: 'hidden' });
 await page.keyboard.press('Escape');
 const filtersRestored = page.waitForRequest(request => request.url().includes('GetTableData'));
 await page.locator('p-buttongroup button').nth(1).click();
 const queryAfterFiltersView = (await filtersRestored).postDataJSON();
 assert.deepEqual(queryAfterFiltersView.filter, queryBeforeColumnsView.filter);
 assert.ok(!queryAfterFiltersView.columns.includes('email'), 'Restoring filters must not show a hidden column');
 await activeUsernameIcon.waitFor();
 assert.equal(await page.locator('th#email-header').count(), 0);
 await page.locator('ecs-primeng-table').evaluate(element => {
  const component = window.ng.getComponent(element);
  component.tableOptions.views.showScopeIcons = false;
  window.ng.applyChanges(component);
 });
 await viewButton.locator('.ecs-view-scope-icon').waitFor({ state: 'hidden' });
 await assertViewButtonHeights();
 await viewButton.hover();
 await page.getByRole('tooltip').waitFor();
 assert.equal(await page.getByRole('tooltip').innerText(), 'Saved filters');
 await page.mouse.move(0, 0);
 await page.getByRole('tooltip').waitFor({ state: 'hidden' });

 await page.setViewportSize({ width: 390, height: 844 });
 await hamburger.click();
 await page.getByRole('menuitem', { name: 'Modify columns', exact: true }).click();
 await page.getByRole('dialog').waitFor();
 assert.ok(await page.getByRole('dialog').getByText('Email', { exact: true }).count(), 'Hidden column missing from selector');
 assert.deepEqual(errors, []);
 console.log('Browser checks passed: responsive layout, filter indicators, partial view creation and section validation.');
} finally {
 await browser.close();
 await new Promise(resolve => server.close(resolve));
}
