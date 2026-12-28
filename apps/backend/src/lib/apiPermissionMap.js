import { ACTIONS, hasPermission, MODULES } from '@wrs/shared';

import { forbidden } from '../utils/errors.js';

/** Longest-prefix wins — order matters (more specific first). */
const API_PREFIX_MODULES = [
  ['/api/shop-email-settings', MODULES.SHOPS],
  ['/api/custom-order-fields', MODULES.CUSTOM_ORDERS],
  ['/api/custom-orders', MODULES.CUSTOM_ORDERS],
  ['/api/security-charges', MODULES.SECURITY],
  ['/api/security-accounts', MODULES.ACCOUNTS],
  ['/api/payments/security-transactions', MODULES.SECURITY],
  ['/api/payments/security-due', MODULES.SECURITY],
  ['/api/income-entries', MODULES.INCOME],
  ['/api/expense-entries', MODULES.EXPENSES],
  ['/api/journal-vouchers', MODULES.VOUCHERS],
  ['/api/receipt-vouchers', MODULES.VOUCHERS],
  ['/api/payment-vouchers', MODULES.VOUCHERS],
  ['/api/credit-notes', MODULES.CREDIT_NOTES],
  ['/api/payment-accounts', MODULES.ACCOUNTS],
  ['/api/bill-templates', MODULES.BILL_TEMPLATES],
  ['/api/system-logs', MODULES.AUDIT_LOGS],
  ['/api/washing-queue', MODULES.LAUNDRY],
  ['/api/dashboard', MODULES.DASHBOARD],
  ['/api/configurations', MODULES.SETTINGS],
  ['/api/categories', MODULES.CATEGORIES],
  ['/api/time-slots', MODULES.SETTINGS],
  ['/api/accessories', MODULES.ACCESSORIES],
  ['/api/products', MODULES.PRODUCTS],
  ['/api/orders', MODULES.BOOKING],
  ['/api/customers', MODULES.CUSTOMERS],
  ['/api/payments', MODULES.PAYMENTS],
  ['/api/sales', MODULES.SALES],
  ['/api/purchases', MODULES.PURCHASES],
  ['/api/laundry', MODULES.LAUNDRY],
  ['/api/imports', MODULES.BULK_IMPORT],
  ['/api/ip-whitelist', MODULES.SETTINGS],
  ['/api/gst', MODULES.REPORTS],
  // Report screens are checked per sidebar screen (menu key falls back to Reports when unset).
  ['/api/reports/daily-cashbook', 'menu.daily_cashbook'],
  ['/api/reports/product-performance', 'menu.product_performance'],
  ['/api/reports/booking-summary', 'menu.booking_summary'],
  ['/api/reports/pending-bills', 'menu.pending_bills'],
  ['/api/reports/bill-book-numbers', 'menu.delivery'],
  ['/api/reports/income-expense', 'menu.income_expense'],
  ['/api/reports/account-ledger', 'menu.account_ledger'],
  ['/api/reports/trial-balance', 'menu.trial_balance'],
  ['/api/reports/salesman', 'menu.salesman_report'],
  ['/api/reports/product-history', 'menu.product_history'],
  ['/api/reports', MODULES.REPORTS],
  ['/api/reminders', MODULES.SETTINGS],
  ['/api/drafts', MODULES.BOOKING],
  ['/api/uploads', MODULES.PRODUCTS],
  ['/api/whatsapp', MODULES.SETTINGS],
  ['/api/shops', MODULES.SHOPS],
  ['/api/users', MODULES.USERS],
  ['/api/roles', MODULES.SETTINGS],
];

const SKIP_PREFIXES = ['/api/auth', '/health'];

const BILLING = [MODULES.BOOKING, MODULES.SALES, MODULES.CUSTOM_ORDERS];
const BILLING_AND_STOCK = [...BILLING, MODULES.PURCHASES];

/**
 * Lookups the billing screens read from other modules. The permission editor grants
 * only the ticked screen's own module, so these read-only paths also pass for anyone
 * who may use a billing screen. Deliberately not here: /api/users (returns every
 * user's permissions and commission) and the rest of Settings (roles, IP whitelist).
 */
const LOOKUP_GRANTS = [
  ['/api/products', BILLING_AND_STOCK],
  ['/api/accessories', BILLING_AND_STOCK],
  ['/api/categories', BILLING_AND_STOCK],
  ['/api/customers', BILLING],
  ['/api/payment-accounts', [...BILLING_AND_STOCK, MODULES.PAYMENTS]],
  ['/api/security-accounts', [...BILLING, MODULES.PAYMENTS]],
  ['/api/time-slots', BILLING],
  ['/api/configurations/app-settings', BILLING],
  ['/api/bill-templates', BILLING],
  ['/api/credit-notes/balance-by-phones', [MODULES.BOOKING]],
];

/** Screens other than Products whose forms attach photos (product note, custom order, expense bill…). */
const PHOTO_MODULES = [
  ...BILLING_AND_STOCK,
  MODULES.CUSTOMERS,
  MODULES.EXPENSES,
  MODULES.ACCESSORIES,
];

/** Writes a permission already implies: [method, path, module, action]. */
const WRITE_GRANTS = [
  // The booking form creates a walk-in customer inline.
  ['POST', '/api/customers/quick-availability', MODULES.BOOKING, ACTIONS.CREATE],
  ['POST', '/api/customers/quick-availability', MODULES.SALES, ACTIONS.CREATE],
  // Booking Edit already takes money through delivery/return settlement.
  ['POST', '/api/payments', MODULES.BOOKING, ACTIONS.EDIT],
  // Uploading only stores a new file; saving it on a record still needs that record's permission.
  ...PHOTO_MODULES.flatMap((mod) =>
    [ACTIONS.CREATE, ACTIONS.EDIT].map((action) => ['POST', '/api/uploads/signed-url', mod, action])
  ),
];

/**
 * True when a billing permission the user holds covers this request.
 * @param {object} user
 * @param {string} path
 * @param {string} method
 */
export function isCoveredByBillingPermission(user, path, method) {
  const m = String(method || 'GET').toUpperCase();
  if (m === 'GET' || m === 'HEAD') {
    return LOOKUP_GRANTS.some(
      ([prefix, modules]) =>
        (path === prefix || path.startsWith(`${prefix}/`)) &&
        modules.some(
          (mod) =>
            hasPermission(user, mod, ACTIONS.VIEW) ||
            hasPermission(user, mod, ACTIONS.CREATE) ||
            hasPermission(user, mod, ACTIONS.EDIT)
        )
    );
  }
  return WRITE_GRANTS.some(
    ([method_, exact, mod, action]) =>
      m === method_ && path === exact && hasPermission(user, mod, action)
  );
}

/**
 * @param {string} method
 */
export function httpMethodToAction(method) {
  const m = String(method || 'GET').toUpperCase();
  if (m === 'GET' || m === 'HEAD') return ACTIONS.VIEW;
  if (m === 'POST') return ACTIONS.CREATE;
  if (m === 'PUT' || m === 'PATCH') return ACTIONS.EDIT;
  if (m === 'DELETE') return ACTIONS.DELETE;
  return ACTIONS.VIEW;
}

export function resolveApiAction(path, method) {
  const cleanPath = String(path || '').split('?')[0];
  if (
    String(method || '').toUpperCase() === 'POST' &&
    (cleanPath === '/api/products/visual-search' ||
      cleanPath === '/api/accessories/visual-search' ||
      cleanPath === '/api/accessories/visual-search/pick')
  ) {
    return ACTIONS.VIEW;
  }
  if (
    String(method || '').toUpperCase() === 'POST' &&
    /^\/api\/gst\/[^/]+\/convert-to-kaccha$/.test(cleanPath)
  ) {
    return ACTIONS.APPROVE;
  }
  if (
    String(method || '').toUpperCase() === 'POST' &&
    /^\/api\/whatsapp\/messages\/(send|resend)$/.test(cleanPath)
  ) {
    return ACTIONS.PRINT;
  }
  if (
    String(method || '').toUpperCase() === 'POST' &&
    /^\/api\/orders\/[^/]+\/((delivery|return)-settlement|checklist-command)$/.test(cleanPath)
  ) {
    return ACTIONS.EDIT;
  }
  return httpMethodToAction(method);
}

/**
 * @param {string} url
 */
export function resolveApiModule(url) {
  const path = String(url || '').split('?')[0];
  if (SKIP_PREFIXES.some((p) => path.startsWith(p))) return null;
  if (!path.startsWith('/api/')) return null;
  if (/^\/api\/whatsapp\/messages\/(send|resend)$/.test(path)) return MODULES.BOOKING;
  for (const [prefix, module] of API_PREFIX_MODULES) {
    if (path === prefix || path.startsWith(`${prefix}/`)) return module;
  }
  return null;
}

/**
 * @param {import('fastify').FastifyRequest} request
 */
export function enforceApiPermission(request) {
  const path = request.url.split('?')[0];
  if (SKIP_PREFIXES.some((p) => path.startsWith(p))) return;
  if (!path.startsWith('/api/')) return;
  if (!request.authUser) return;

  const moduleName = resolveApiModule(path);
  if (!moduleName) return;

  const action = resolveApiAction(path, request.method);
  const ok =
    hasPermission(request.authUser, moduleName, action) ||
    isCoveredByBillingPermission(request.authUser, path, request.method);
  if (!ok) {
    throw forbidden(`Missing permission: ${moduleName}.${action}`);
  }
}
