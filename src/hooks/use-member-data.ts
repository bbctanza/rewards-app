import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

export function useMemberData<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(false);

    try {
      const result = await load(controller.signal);
      if (!controller.signal.aborted) setData(result);
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [load]);

  useFocusEffect(useCallback(() => {
    refresh();
    return () => request.current?.abort();
  }, [refresh]));

  return { data, loading, error, refresh };
}
