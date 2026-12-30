import { useState, useEffect, useCallback } from 'react';

interface SWRegistration {
  needRefresh: boolean;
  offlineReady: boolean;
  updateServiceWorker: (reloadPage?: boolean) => Promise<void>;
}

// Hook para detectar atualização do SW
export function useSWUpdate() {
  const [swState, setSwState] = useState<SWRegistration | null>(null);

  useEffect(() => {
    // Import dinâmico do registro do SW (só funciona no build com PWA)
    import('virtual:pwa-register').then(({ registerSW }) => {
      const updateSW = registerSW({
        onNeedRefresh() {
          setSwState({
            needRefresh: true,
            offlineReady: false,
            updateServiceWorker: async (reload = true) => {
              await updateSW(reload);
            },
          });
        },
        onOfflineReady() {
          setSwState((prev) => ({
            ...prev,
            needRefresh: false,
            offlineReady: true,
            updateServiceWorker: async () => {},
          }));
        },
        onRegisterError() {
          console.error('SW registration error');
        },
      });
    }).catch(() => {
      // virtual:pwa-register não existe em dev, ignora silenciosamente
    });
  }, []);

  const update = useCallback(async () => {
    if (swState?.needRefresh) {
      await swState.updateServiceWorker(true);
    }
  }, [swState]);

  return {
    needRefresh: swState?.needRefresh ?? false,
    offlineReady: swState?.offlineReady ?? false,
    update,
  };
}
