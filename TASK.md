# Task: search and figures of the stock and order rows (`utils/stockSearch.ts`)

`utils/stockSearch.ts` prepares what the rows of a stock screen show, and decides if a search finds a row. The screen itself is not in
this part; it calls these functions. Correct or write the four functions marked `TODO`. The functions above them are right: leave them.
Change only `utils/stockSearch.ts` and add `test/`. Keep every exported name and signature. CONTRACT.md is fixed; its helper file
`utils/lotView.ts` is a stand-in here, and so is `utils.ts`: use them, do not edit them.

A search is case-insensitive and finds a value typed as it is shown, in English and in Arabic, whatever the screen language.

1. `componentHit(item, query, view)`: true when the query is found in what the row of this stock record shows. Under a supplier filter
   the screen passes a record with that supplier's quantities, but `supplierLots` still lists every supplier.
   - Fault: it also finds suppliers that the row does not show. Search only the lots under `view.supplierFilter` (`lotsForView`).
     Filter Alpha, search "Delta": not found. A `supplierName` on the record itself is not shown either, so it is not searched.
   - Fault: a record without `poNumber` shows "#N/A"; only "N/A" is found. Both must be found, and neither when it has a `poNumber`.
   - The other values stay found: the contract's search fields, quantities, reserved, available (quantity less reserved), cost, value
     (quantity x cost), the PO and order texts, `view.more`.
2. `timerWords(order, limitHrs, now)`: the texts to search for the time limit status of an order: exactly the texts of `timerState`,
   both languages. Example: "Overdue by 529h 0m" and "متأخر بمقدار 529س 0د".
3. `lineView(item, from, to, suppliers, supplierFilter)`: units number `from`..`to` of an order line that the filter shows. `qty` is the
   sum of the lots.
4. `deliverView(item, suppliers, supplierFilter)`: `stock` = units in the hub and not sent; `approved` = units approved and not sent,
   never below 0, and under a filter never more than are in the hub.

Decimal quantities, in all four: round every sum and every remainder to 3 decimals (`round3` of `utils/lotView.ts`, never -0) before it
is compared, searched or returned.
- A line of 2.2 from Alpha and 1.1 from Delta, units 0 to 3.3: `qty` 2.2 and 1.1 under the filters, 3.3 without a filter.
- 0.1 and 0.7: `qty` 0.8. In the hub 0.8, sent 0.1, approved 0.8: `stock` 0.7 and `approved` 0.7. Sent 0.8 of 0.8: 0 and no lots.
- 0.8 in stock, 0.1 reserved: "0.7" is found, "0.70000" is not.

Missing or odd fields (no logs, no lots, no supplier list entry) never crash.

## Success
`test/stockSearch.test.mjs` holds at least 6 scenarios, all passing with `node test/stockSearch.test.mjs` (node 24): filter and search; "#N/A" and "N/A"; the status
text in both languages; the decimal cases above; a record without `supplierLots`.

## Answers

The newest work is pull request 1 of this repository (commit 93b8a56f3a2c): start from it and keep all of it. One fault is left.

- `componentHit`: the stock value is not found as the row shows it when quantity x cost lies just under half a cent. The row formats the
  plain product: 0.3 x 0.75 is 0.22499999999999998 and shows "0.22 L.E."; 2.3 x 1.15 shows "2.64 L.E.". The search first cleans the
  product with `toPrecision(15)` and so holds "0.23 L.E." and "2.65 L.E.": the shown text is not found.
- Correct: `amountForms` gets the plain `inStock * cost`. The cleaned number may stay for the raw form only.
- Add to the test, for both products and in both languages ("L.E." and "ج.م."): the shown text is found, and "0.23 L.E." and
  "2.65 L.E." are not. The scenarios that exist stay and pass.
- Change nothing else.
