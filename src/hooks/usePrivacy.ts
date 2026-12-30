import { useSyncExternalStore } from 'react';
import { isValuesHidden, setValuesHidden, subscribePrivacy } from '@/lib/privacy';

/**
 * Call this in any component that shows amounts, so it re-renders when the
 * eye button is toggled.
 */
export function usePrivacy() {
  const hidden = useSyncExternalStore(subscribePrivacy, isValuesHidden, isValuesHidden);
  return { hidden, toggle: () => setValuesHidden(!hidden), setHidden: setValuesHidden };
}
