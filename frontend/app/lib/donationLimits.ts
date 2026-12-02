/**
 * Donation request limits, mirrored from backend/app/routers/payment.py so obviously bad
 * requests are refused before they reach the backend (the backend enforces them too).
 */
export const MAX_QUANTITY_PER_ITEM = 50;
export const MAX_TOTAL_QUANTITY = 100;
export const MAX_ITEM_KEYS = 10;
export const MAX_NAME_LENGTH = 100;

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Returns an error message for the browser, or null when the items are acceptable. */
export function checkDonationItems(items: unknown): string | null {
  if (!items || typeof items !== "object" || Array.isArray(items)) return "Missing `items`";
  const entries = Object.entries(items as Record<string, unknown>);
  if (entries.length > MAX_ITEM_KEYS) return "Too many items";
  let total = 0;
  for (const [, value] of entries) {
    if (!value || typeof value !== "object") return "Invalid item";
    const qty = (value as Record<string, unknown>).quantity ?? 0;
    if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 0 || qty > MAX_QUANTITY_PER_ITEM) {
      return `Quantity must be an integer from 0 to ${MAX_QUANTITY_PER_ITEM}`;
    }
    total += qty;
  }
  if (total > MAX_TOTAL_QUANTITY) return `Total quantity must be at most ${MAX_TOTAL_QUANTITY}`;
  return null;
}

/** Returns an error message, or null when the (optional) customer is acceptable. */
export function checkDonationCustomer(customer: unknown): string | null {
  if (customer === undefined || customer === null) return null;
  if (typeof customer !== "object") return "Invalid customer";
  const { email, name } = customer as Record<string, unknown>;
  if (typeof email !== "string" || email.trim().length > 254 || !EMAIL_RE.test(email.trim())) {
    return "Invalid email";
  }
  if (name !== undefined && name !== null && (typeof name !== "string" || name.length > MAX_NAME_LENGTH)) {
    return `Name must be at most ${MAX_NAME_LENGTH} characters`;
  }
  return null;
}
