/** Kept apart from printBill.js so clearing it does not load the bill templates at startup. */
let cached = null;

export function getCachedBillNotes(shopId) {
  return cached?.shopId === shopId ? cached.html : null;
}

export function setCachedBillNotes(shopId, html) {
  cached = { shopId, html };
}

export function invalidateBillNotesCache() {
  cached = null;
}
