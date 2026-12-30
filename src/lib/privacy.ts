/**
 * "Hide values" mode (eye button): every amount shown with formatCurrency
 * becomes "R$ •••••". The choice is remembered on the device.
 */
const STORAGE_KEY = 'cf-hide-values';

let hidden = (() => {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
})();

const listeners = new Set<() => void>();

export function isValuesHidden() {
  return hidden;
}

export function setValuesHidden(value: boolean) {
  hidden = value;
  try {
    localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
  } catch {
    // ignore
  }
  listeners.forEach((l) => l());
}

export function subscribePrivacy(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const HIDDEN_VALUE = 'R$ •••••';
