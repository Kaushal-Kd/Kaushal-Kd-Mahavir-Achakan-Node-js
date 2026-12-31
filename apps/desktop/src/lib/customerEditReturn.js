/**
 * Hands a customer saved on Edit Customer back to the booking that opened it. The booking
 * restores itself from its draft, which still holds the details from before the edit.
 */
let savedCustomer = null;

/** @param {object|null|undefined} customer */
export function rememberCustomerEdit(customer) {
  savedCustomer = customer?.id ? customer : null;
}

/** Returns the saved customer once, and only to a booking of that same customer. */
export function takeCustomerEdit(customerId) {
  const customer = savedCustomer;
  if (!customerId) return null;
  savedCustomer = null;
  return customer && String(customer.id) === String(customerId) ? customer : null;
}
