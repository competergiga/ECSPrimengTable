import '@angular/compiler';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEnvironmentInjector, runInInjectionContext } from '@angular/core';
import { HttpResponse } from '@angular/common/http';
import { of, Subject } from 'rxjs';
import {
  ECSPrimengTable, ECSPrimengTableI18nService, ECSPrimengTableService, createTableOptions, DeviceType
} from '../dist/ecs-primeng-table/fesm2022/eternalcodestudio-primeng-table.mjs';

function setup(options) {
  const injector = createEnvironmentInjector([ECSPrimengTableI18nService]);
  const actions = [], queries = [], errors = [];
  const response = new Subject();
  const service = {
    handleButtonsClick: (action, row) => action(row),
    executeContextMenuAction: ECSPrimengTableService.prototype.executeContextMenuAction,
    http: { handleHttpPostRequest: (url, request) => {
      actions.push({ url, request }); return response;
    } },
    fetchTableData: (url, request) => {
      queries.push(structuredClone(request));
      return of(new HttpResponse({ body: { page: request.page, data: [], totalRecords: 100, totalRecordsNotFiltered: 100 } }));
    },
    handleTableError: (...args) => errors.push(args)
  };
  const c = runInInjectionContext(injector, () => new ECSPrimengTable(service, { showToast() {} }));
  c.tableOptions = createTableOptions({ urlTableConfiguration: '/config', urlTableData: '/data', ...options });
  c.initialConfigurationFetched = true;
  c.initialStateApplied = true;
  c.responsiveRowMenu = { hide() {}, show() {} };
  c.rowContextMenu = { hide() {}, show() {} };
  return { c, actions, queries, errors, response, close: () => injector.destroy() };
}

const event = () => ({ preventDefault() { this.prevented = true; }, stopPropagation() {} });
const menu = options => ({ contextMenu: { url: '/row-action', options } });

test('conditions support multiple typed values, missing fields, callbacks and unconditional options', () => {
  const x = setup(menu([
    { label: 'First', value: 1, conditionCol: 'state', conditionValues: [1, 2] },
    { label: 'Second', value: 2, conditionCol: 'state', conditionValues: [3, 4] },
    { label: 'Always', value: 3 },
    { label: 'Flag', value: 4, conditionCol: 'active', conditionValues: [false] },
    { label: 'Empty', value: 5, conditionCol: 'state', conditionValues: [] },
    { label: 'Missing values', value: 6, conditionCol: 'state' },
    { label: 'Callback', value: 7, enabledCondition: row => row.state === 4 }
  ]));
  const disabled = row => x.c.contextMenuButtons(row).map(item => item.disabled);
  assert.deepEqual(disabled({ state: 2, active: false }), [false, true, false, false, true, true, true]);
  assert.deepEqual(disabled({ state: 4 }), [true, false, false, true, true, true, false]);
  assert.deepEqual(disabled({ state: '1' }), [true, true, false, true, true, true, true]);
  assert.deepEqual(disabled({ state: null }), disabled({}));
  x.close();
});

test('right-click and button menus preserve icon/styles, row dispatch and existing actions', () => {
  let edited;
  const option = { label: 'Approve', value: 'approve', icon: 'pi pi-check', styleClass: 'approve', style: { color: 'green' } };
  const x = setup({ ...menu([option]), rows: { action: { buttons: [{ label: 'Edit', action: row => { edited = row; } }] } } });
  const first = { rowID: 'first' }, second = { rowID: 'second' };
  const e = event(); x.c.openContextMenu(e, first);
  assert.equal(e.prevented, true);
  assert.equal(x.c.contextMenuItems[0].icon, option.icon);
  assert.match(x.c.contextMenuItems[0].styleClass, /\bapprove\b/);
  assert.deepEqual(x.c.contextMenuItems[0].style, option.style);
  x.c.openRowMenu(event(), second);
  assert.deepEqual(x.c.rowMenuItems.filter(item => !item.separator).map(item => item.label), ['Edit', 'Approve']);
  x.c.rowMenuItems[0].command(); assert.equal(edited, second);
  x.c.openRowMenu(event(), second, true);
  assert.equal(x.c.rowMenuItems.length, 1);
  x.c.rowMenuItems[0].command();
  assert.deepEqual(x.actions, [{ url: '/row-action', request: { rowID: 'second', value: 'approve' } }]);
  x.close();
});

test('success refreshes the same query including hidden condition fields and blocks repeated requests', () => {
  const x = setup(menu([{ value: 1, conditionCol: 'state', conditionValues: [1, 2] }]));
  x.c.tableOptions.columns.shown = [{ field: 'name' }];
  const query = { first: 50, rows: 25, multiSortMeta: [{ field: 'name', order: -1 }],
    filters: { name: [{ value: 'Ana', matchMode: 'contains', operator: 'and' }] } };
  x.c.globalSearchText = 'Ana';
  x.c.fetchTableData(query);
  assert.deepEqual(x.queries[0].columns, ['name', 'state']);
  const row = { rowID: 'guid', state: 1 };
  x.c.openContextMenu(event(), row);
  const command = x.c.contextMenuItems[0].command;
  command(); command();
  assert.equal(x.c.contextMenuActionPending, true);
  assert.equal(x.actions.length, 1);
  assert.equal(x.queries.length, 1);
  x.response.next(new HttpResponse({ status: 204 })); x.response.complete();
  assert.equal(x.c.contextMenuActionPending, false);
  assert.equal(x.queries.length, 2);
  assert.deepEqual(x.queries[1], x.queries[0]);
  assert.equal(x.c.currentPage, 2);
  assert.deepEqual(x.c.tableOptions.columns.shown.map(col => col.field), ['name']);
  x.close();
});

test('stale permissions, HTTP errors, invalid configuration and teardown never dispatch or refresh incorrectly', () => {
  const x = setup(menu([{ value: 1, conditionCol: 'state', conditionValues: [1] }]));
  const row = { rowID: 'guid', state: 1 };
  x.c.openContextMenu(event(), row);
  row.state = 2; x.c.contextMenuItems[0].command();
  assert.equal(x.actions.length, 0);
  row.state = 1; x.c.contextMenuItems[0].command();
  const failure = new Error('HTTP 409');
  x.response.error(failure);
  assert.equal(x.c.contextMenuActionPending, false);
  assert.equal(x.queries.length, 0);
  assert.deepEqual(x.errors[0], [failure, 'Row action error']);
  x.c.openContextMenu(event(), { state: 1 }); x.c.contextMenuItems[0].command();
  x.c.tableOptions.contextMenu.url = '';
  x.c.openContextMenu(event(), row); x.c.contextMenuItems[0].command();
  assert.equal(x.actions.length, 1);
  assert.equal(x.errors.length, 3);
  x.close();

  const y = setup(menu([{ value: 1 }]));
  y.c.openContextMenu(event(), { rowID: 'guid' }); y.c.contextMenuItems[0].command();
  y.close(); y.response.next(new HttpResponse({ status: 204 }));
  assert.equal(y.queries.length, 0);
  assert.equal(y.c.contextMenuActionPending, false);
});

test('unconfigured tables preserve native context menu and their action column', () => {
  const x = setup();
  const e = event(); x.c.openContextMenu(e, { rowID: 1 });
  assert.equal(e.prevented, undefined);
  assert.equal(x.c.hasContextMenu, false);
  assert.equal(x.c.hasRowActions, false);
  assert.equal(x.c.actionColumnWidth, 150);
  x.close();
});

test('context menu reserves a compact action column only on tablet/mobile, not desktop', () => {
  const x = setup({ ...menu([{ label: 'Approve', value: 1 }]), responsive: { rowMenu: true } });
  assert.equal(x.c.hasContextMenu, true);
  assert.equal(x.c.hasRowActions, false);
  for (const device of [DeviceType.Tablet, DeviceType.Mobile]) {
    x.c.deviceType = device;
    assert.equal(x.c.compactRows, true);
    assert.equal(x.c.hasRowActions, true);
    assert.equal(x.c.actionColumnWidth, 56);
  }
  x.c.deviceType = DeviceType.Desktop;
  assert.equal(x.c.compactRows, false);
  assert.equal(x.c.hasRowActions, false);
  x.c.tableOptions.rows.action = { width: 110, buttons: [{ label: 'Edit' }] };
  assert.equal(x.c.hasRowActions, true);
  assert.equal(x.c.actionColumnWidth, 110, 'Desktop must not reserve space for a hidden trigger.');
  x.close();
});
