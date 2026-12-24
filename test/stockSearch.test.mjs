import assert from 'node:assert/strict';
import { componentHit, timerWords, timerState, lineView, deliverView } from '../utils/stockSearch.ts';

const suppliers = [{ id: 's1', name: 'Alpha' }, { id: 's2', name: 'Delta' }];
const view = (supplierFilter = '', more = []) => ({ suppliers, supplierFilter, poLinked: false, more });
const lot = (supplierId, supplierName, quantity, reserved = 0) => ({ supplierId, supplierName, quantity, reserved });
const line = (a, b) => ({
  productionType: 'TRADING',
  components: [
    { source: 'PURCHASE', supplierId: 's1', supplierName: 'Alpha', receivedQty: a },
    { source: 'PURCHASE', supplierId: 's2', supplierName: 'Delta', receivedQty: b },
  ],
});

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok -', name); };

test('filter and search show only the filtered supplier', () => {
  const item = { sku: 'X-1', supplierName: 'Gamma', quantityInStock: 5, supplierLots: [lot('s1', 'Alpha', 5), lot('s2', 'Delta', 4)] };
  assert.equal(componentHit(item, 'Delta', view('s1')), false);
  assert.equal(componentHit(item, 'alpha', view('s1')), true);
  assert.equal(componentHit(item, 'Delta', view()), true);
  assert.equal(componentHit(item, 'Gamma', view()), false);
  assert.equal(componentHit(item, 'x-1', view('s1')), true);
  assert.equal(componentHit(item, 'shown', view('s1', ['Shown text'])), true);
});

test('#N/A and N/A', () => {
  for (const q of ['#N/A', 'N/A', 'n/a']) {
    assert.equal(componentHit({ sku: 'a' }, q, view()), true);
    assert.equal(componentHit({ sku: 'a', poNumber: '77' }, q, view()), false);
  }
  assert.equal(componentHit({ poNumber: '77' }, '#77', view()), true);
});

test('status text in both languages', () => {
  const now = Date.UTC(2026, 0, 30);
  const order = { status: 'NEW', logs: [{ status: 'NEW', timestamp: new Date(now - 539 * 3600000).toISOString() }] };
  assert.deepEqual(timerWords(order, 10, now), ['Overdue by 529h 0m', 'متأخر بمقدار 529س 0د']);
  const left = timerState(order, 600, now);
  assert.deepEqual(timerWords(order, 600, now), [left.en, left.ar]);
  assert.doesNotThrow(() => timerWords({}, 1, now));
});

test('decimals: 2.2 and 1.1', () => {
  const item = line(2.2, 1.1);
  assert.equal(lineView(item, 0, 3.3, suppliers, 's1').qty, 2.2);
  assert.equal(lineView(item, 0, 3.3, suppliers, 's2').qty, 1.1);
  assert.equal(lineView(item, 0, 3.3, suppliers, '').qty, 3.3);
});

test('decimals: 0.1 and 0.7, delivery', () => {
  const item = { ...line(0.1, 0.7), hubReceivedQty: 0.8, dispatchedQty: 0.1, approvedForDispatchQty: 0.8 };
  assert.equal(lineView(item, 0, 0.8, suppliers, '').qty, 0.8);
  const d = deliverView(item, suppliers, '');
  assert.equal(d.stock, 0.7);
  assert.equal(d.approved, 0.7);
  const gone = deliverView({ ...item, dispatchedQty: 0.8 }, suppliers, '');
  assert.deepEqual(gone, { lots: [], stock: 0, approved: 0 });
  assert.ok(Object.is(deliverView({ ...item, approvedForDispatchQty: 0 }, suppliers, '').approved, 0));
});

test('under a filter approved is never more than in the hub', () => {
  const item = { ...line(2, 0), hubReceivedQty: 1, approvedForDispatchQty: 2 };
  assert.equal(deliverView(item, suppliers, 's1').approved, 1);
});

test('decimals: available 0.7 is found, 0.70000 is not', () => {
  const item = { quantityInStock: 0.8, quantityReserved: 0.1, lastCost: 0 };
  assert.equal(componentHit(item, '0.7', view()), true);
  assert.equal(componentHit(item, '0.70000', view()), false);
  assert.equal(componentHit({ quantityInStock: 3, lastCost: 0.1 }, '0.30000', view()), false);
});

test('value from 1e10 up keeps its cents', () => {
  assert.equal(componentHit({ quantityInStock: 1000001, lastCost: 12345.67 }, '12,345,682,345.67', view()), true);
});

test('record without supplierLots, missing and odd fields', () => {
  const item = { sku: 'b', quantityInStock: 2 };
  assert.equal(componentHit(item, 'No supplier recorded', view()), true);
  assert.equal(componentHit(item, 'لا يوجد مورد مسجل', view('__none__')), true);
  assert.equal(componentHit(item, 'Alpha', view()), false);
  for (const odd of [undefined, null, {}, { supplierLots: null, logs: null }, { supplierLots: [null], components: [null] }]) {
    assert.doesNotThrow(() => componentHit(odd, 'x', view('s1')));
    assert.doesNotThrow(() => timerWords(odd, 1, 0));
    assert.doesNotThrow(() => lineView(odd, 0, 1, [], 's1'));
    assert.doesNotThrow(() => deliverView(odd, undefined, ''));
  }
});

console.log(`${n} scenarios passed`);
