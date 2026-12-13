/**
 * "Remember my details on this device".
 * The name and phone number are kept in this browser's localStorage only,
 * and only if the customer ticks the box. Nothing extra is sent to the server.
 */

const STORAGE_KEY = 'slotkeeper.customer';

export interface SavedCustomer {
  customerName: string;
  customerPhone: string;
}

export function loadSavedCustomer(): SavedCustomer | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');

    // Stored data can be edited by hand, so check its shape before trusting it.
    if (
      typeof saved === 'object' &&
      saved !== null &&
      'customerName' in saved &&
      'customerPhone' in saved &&
      typeof saved.customerName === 'string' &&
      typeof saved.customerPhone === 'string'
    ) {
      return { customerName: saved.customerName, customerPhone: saved.customerPhone };
    }
    return null;
  } catch {
    // Not valid JSON: behave as if nothing was saved.
    return null;
  }
}

export function saveCustomer(customer: SavedCustomer): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(customer));
}

export function clearSavedCustomer(): void {
  localStorage.removeItem(STORAGE_KEY);
}
