const SALES_LIST_SORT = {
  high: '-s.bill_no,-s.created_at',
  low: 's.bill_no,-s.created_at',
  az: 's.customer_name,-s.bill_no,-s.created_at',
  za: '-s.customer_name,-s.bill_no,-s.created_at',
  bill_book_asc: 's.bill_book_no,-s.bill_no',
  bill_book_desc: '-s.bill_book_no,-s.bill_no',
};

/** Bill sequence high→low by default. A–Z / Z–A is customer name, then bill no. */
export function resolveSalesListSort(query = {}) {
  const key = String(query.sort_by || '').trim();
  if (SALES_LIST_SORT[key]) return SALES_LIST_SORT[key];
  return SALES_LIST_SORT.high;
}
