// Display and search of stock and order lines per supplier, used by the stock screen. The stock logic is in ./lotView.
import { objList, plainText, numOf } from '../utils.ts';
import { NO_SUPPLIER, SHOWN_LABELS, round3, lotKey, lotsForView, matchesSearch, matchesShown, orderItemLots, qtyForms, amountForms } from './lotView.ts';

type NamedSupplier = { id?: string; name?: string };

export const noSupplierText = (isAr: boolean): string => (isAr ? 'لا يوجد مورد مسجل' : 'No supplier recorded');

/** The name shown for a lot: the supplier list's name first, then the stored one. */
export const supplierLabel = (lot: any, suppliers: NamedSupplier[], isAr: boolean): string =>
  plainText(suppliers.find(s => s.id === lot?.supplierId)?.name) || plainText(lot?.supplierName) || plainText(lot?.supplierId) || noSupplierText(isAr);

/** Order-line lots carry the name stored on the part; the supplier list name is preferred. */
export const namedLots = (lots: any[], suppliers: NamedSupplier[]): any[] =>
  lots.map(l => ({ ...l, supplierName: plainText(suppliers.find(s => s.id === l.supplierId)?.name) || plainText(l.supplierName) }));

/** Everything a search may type to find these lots by supplier (no lots = no supplier recorded, in both languages). */
export const supplierWords = (lots: any[], suppliers: NamedSupplier[]): string[] => {
  const none = [noSupplierText(false), noSupplierText(true)];
  if (!lots.length) return none;
  return lots.flatMap(l => (lotKey(l) === NO_SUPPLIER ? none : [supplierLabel(l, suppliers, false), plainText(l.supplierName)]));
};

export const lotQtyWords = (lots: any[], unit: unknown): string[] => lots.flatMap(l => qtyForms(l.quantity, unit));

/** The status text of the time limit of an order at the moment `now` (ms), in both languages. */
export function timerState(order: any, limitHrs: number, now: number): { isOver: boolean; en: string; ar: string } {
  const lastLog = [...objList<any>(order?.logs)].reverse().find(l => l.status === order.status);
  const start = new Date(lastLog ? lastLog.timestamp : order?.dataEntryTimestamp).getTime();
  const remaining = limitHrs * 3600000 - (now - start);
  const isOver = remaining < 0;
  const left = Math.abs(remaining);
  const hrs = Math.floor(left / 3600000);
  const mins = Math.floor((left % 3600000) / 60000);
  const en = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  const ar = hrs > 0 ? `${hrs}س ${mins}د` : `${mins}د`;
  return isOver ? { isOver, en: `Overdue by ${en}`, ar: `متأخر بمقدار ${ar}` } : { isOver, en: `SLA: ${en} left`, ar: `المتبقي: ${ar}` };
}

/** What a search may type to find an order by that status text: the same text as shown, both languages. */
export function timerWords(order: any, limitHrs: number, now: number): string[] {
  throw new Error('TODO: not written');
}

/** True when the query is found in what the component stock row shows under the supplier filter. `more`: other shown texts. */
export function componentHit(item: any, query: string, view: { suppliers: NamedSupplier[]; supplierFilter: string; poLinked: boolean; more: string[] }): boolean {
  // TODO: finds suppliers the row does not show, misses "#N/A", does not round
  const lots = lotsForView(item, view.supplierFilter);
  const inStock = numOf(item?.quantityInStock);
  const reserved = numOf(item?.quantityReserved);
  const cost = numOf(item?.lastCost);
  return matchesSearch(item, query)
    || matchesShown(query, [
      qtyForms(inStock, item?.unit), qtyForms(reserved, item?.unit), qtyForms(Math.max(0, inStock - reserved), item?.unit), inStock - reserved,
      amountForms(cost), cost, amountForms(inStock * cost), inStock * cost,
      item?.poNumber ? `#${plainText(item.poNumber)}` : 'N/A', plainText(item?.orderRef) || 'STOCK',
      view.poLinked ? SHOWN_LABELS.linked : SHOWN_LABELS.stocked,
      supplierWords(lots, view.suppliers), lotQtyWords(lots, item?.unit), view.more,
    ]);
}

/** Units number `from`..`to` of an order line that the supplier filter shows, and whose they are. */
export function lineView(item: any, from: number, to: number, suppliers: NamedSupplier[], supplierFilter: string): { item: any; lots: any[]; qty: number } {
  // TODO: does not round
  const lots = lotsForView({ supplierLots: namedLots(orderItemLots(item, from, to), suppliers) }, supplierFilter);
  return { item, lots, qty: lots.reduce((n, l) => n + numOf(l.quantity), 0) };
}

/** An order line waiting for delivery: what is in stock and how much of it is approved, for the supplier filter. */
export function deliverView(item: any, suppliers: NamedSupplier[], supplierFilter: string): { lots: any[]; stock: number; approved: number } {
  // TODO: does not round
  const sent = numOf(item?.dispatchedQty);
  const inHub = numOf(item?.hubReceivedQty);
  const allowed = numOf(item?.approvedForDispatchQty);
  const { lots, qty } = lineView(item, sent, inHub, suppliers, supplierFilter);
  const approved = supplierFilter ? lineView(item, sent, Math.min(inHub, allowed), suppliers, supplierFilter).qty : Math.max(0, allowed - sent);
  return { lots, stock: qty, approved };
}
