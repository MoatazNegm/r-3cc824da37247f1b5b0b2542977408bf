// STAND-IN for a file that is written elsewhere: use it, do not edit it. Only what this part needs is in it.
export const NO_SUPPLIER = '__none__';

const num = (v: any): number => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
/** A sum or remainder of quantities, rounded to 3 decimals (never -0): use it before a figure is compared or shown. */
export const round3 = (v: any): number => Math.round(num(v) * 1000) / 1000 || 0;
const text = (v: any): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

/** The filter value a lot belongs to. */
export function lotKey(lot: any): string { return text(lot?.supplierId) || NO_SUPPLIER; }

export function lotsOf(item: any): any[] {
  if (Array.isArray(item?.supplierLots)) return item.supplierLots.filter((l: any) => l && typeof l === 'object');
  const quantity = round3(item?.quantityInStock);
  if (!quantity) return [];
  return [{ supplierId: null, supplierName: '', quantity, reserved: round3(item?.quantityReserved) }];
}

/** The lots of an item that the supplier filter shows ('' = all), rounded; a lot that holds nothing is not shown. */
export function lotsForView(item: any, filter: string): any[] {
  const lots = lotsOf(item).map(l => ({ ...l, quantity: round3(l.quantity), reserved: round3(l.reserved) })).filter(l => l.quantity || l.reserved);
  return filter ? lots.filter(l => lotKey(l) === filter) : lots;
}

const sumOf = (lots: any[], field: string): number => round3(lots.reduce((s, l) => s + num(l[field]), 0));

export function viewForSupplier(items: any[], filter: string): any[] {
  if (!filter) return items;
  const out: any[] = [];
  (Array.isArray(items) ? items : []).forEach(item => {
    const lots = lotsForView(item, filter);
    const quantity = sumOf(lots, 'quantity');
    const reserved = sumOf(lots, 'reserved');
    if (quantity > 0 || reserved > 0) out.push({ ...item, quantityInStock: quantity, quantityReserved: reserved });
  });
  return out;
}

export function matchesSearch(item: any, query: string): boolean {
  const q = text(query).trim().toLowerCase();
  if (!q) return true;
  const values = [item?.sku, item?.description, item?.category, item?.unit, item?.location, item?.poNumber, item?.orderRef, item?.supplierName,
    ...lotsOf(item).map(l => l.supplierName)];
  return values.some(v => text(v).toLowerCase().includes(q));
}

/** One supplier's on hand and reserved of a stock record; null when the record is not at hand (never the whole stock). */
export function supplierStock(item: any, filter: string): { onHand: number; reserved: number } | null {
  if (!item) return null;
  const lots = lotsForView(item, filter);
  return { onHand: sumOf(lots, 'quantity'), reserved: sumOf(lots, 'reserved') };
}

/**
 * Lots of the units number `from`..`to` of an order line, whose they are. Short version: it knows only bought parts with a `receivedQty`.
 * A portion of a line of several suppliers has no recorded supplier, and neither have units above what was received. The final one also
 * covers parts from stock and parts without a `receivedQty`; the result has this form.
 */
export function orderItemLots(orderItem: any, from: number, to: number, reserved = false): any[] {
  const units = round3(num(to) - Math.max(0, num(from)));
  if (!(units > 0)) return [];
  const lots: any[] = [];
  const add = (supplierId: string | null, supplierName: string, quantity: number) => {
    const same = lots.find(l => l.supplierId === supplierId);
    if (same) same.quantity = round3(same.quantity + quantity); else if (quantity > 0) lots.push({ supplierId, supplierName, quantity });
  };
  (orderItem?.productionType === 'TRADING' && Array.isArray(orderItem.components) ? orderItem.components : [])
    .filter((c: any) => c && c.source !== 'STOCK' && num(c.receivedQty) > 0)
    .forEach((c: any) => add(c.supplierId || null, c.supplierId ? text(c.supplierName) : '', round3(c.receivedQty)));
  add(null, '', Math.max(0, round3(num(to) - sumOf(lots, 'quantity'))));
  const shown = units >= sumOf(lots, 'quantity') ? lots : [lots.length === 1 ? { ...lots[0], quantity: units } : { supplierId: null, supplierName: '', quantity: units }];
  return shown.map(l => ({ ...l, reserved: reserved ? l.quantity : 0 }));
}

/** The opening line the server would refuse to add again: same part number and same supplier. */
export function openingLineFor(lines: any[], partNumber: string, supplierId: string): any {
  const part = text(partNumber).trim().toLowerCase();
  if (!part || !supplierId) return undefined;
  return (Array.isArray(lines) ? lines : []).find(l => l && text(l.partNumber).trim().toLowerCase() === part && l.supplierId === supplierId);
}

/** A name isolated from the direction of the text around it, for places that take plain text only (select options). */
export function isolate(name: any): string { return '\u2068' + text(name) + '\u2069'; }

/** Labels the screens show, English and Arabic, so that a search finds them in either language. */
export const SHOWN_LABELS = {
  linked: ['PO Linked', 'مرتبط بأمر شراء'],
  stocked: ['Stocked', 'مخزون عام'],
  component: ['Component', 'مكون'],
  product: ['Product', 'منتج'],
  trading: ['TRADING', 'تجارة'],
  manufacturing: ['MANUFACTURING', 'تصنيع'],
  tradeReceived: ['Trade Received', 'تم استلام البضاعة التجارية'],
  internalStock: ['Internal Stock', 'مخزون داخلي'],
};

/** A number as typed raw and as the screens format it ("1250.5", "1,250.5", "1,250.50"). */
export function numberForms(value: any): string[] {
  if (value === null || value === undefined || value === '') return [];
  const n = Number(value);
  if (!Number.isFinite(n)) return [String(value)];
  const two = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  return Array.from(new Set([String(value), n.toLocaleString(), n.toLocaleString('en-US'), n.toLocaleString(undefined, two), n.toLocaleString('en-US', two)]));
}

/** A quantity with its unit, as shown. */
export function qtyForms(value: any, unit: any): string[] {
  return numberForms(value).flatMap(f => [f, `${f} ${text(unit)}`]);
}

/** An amount of money, with the currency as shown in either language. */
export function amountForms(value: any): string[] {
  return numberForms(value).flatMap(f => [`${f} L.E.`, `${f} ج.م.`, `L.E. ${f}`]);
}

/** True for an empty query, else when a shown value holds it. Numbers are tried in every shown format. */
export function matchesShown(query: string, values: any[]): boolean {
  const q = text(query).trim().toLowerCase();
  if (!q) return true;
  return values.flat(Infinity).some((v: any) => (typeof v === 'number' ? numberForms(v) : [String(v ?? '')]).some(f => f.toLowerCase().includes(q)));
}
