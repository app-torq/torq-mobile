import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

export interface OfflineContextValue {
  isOffline: boolean;
  lastSyncAt: Date | null;
  markOnline: () => void;
  markOffline: () => void;
}

const OfflineContext = createContext<OfflineContextValue>({
  isOffline: false,
  lastSyncAt: null,
  markOnline: () => {},
  markOffline: () => {},
});

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const [isOffline, setIsOffline] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null);

  const markOnline = useCallback(() => {
    setIsOffline(false);
    setLastSyncAt(new Date());
  }, []);

  const markOffline = useCallback(() => {
    setIsOffline(true);
  }, []);

  const value = useMemo(
    () => ({ isOffline, lastSyncAt, markOnline, markOffline }),
    [isOffline, lastSyncAt, markOnline, markOffline],
  );

  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>;
}

export function useOffline(): OfflineContextValue {
  return useContext(OfflineContext);
}
