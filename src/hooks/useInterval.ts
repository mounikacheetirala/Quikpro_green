import { useEffect, useRef } from "react";

export function useInterval(callback: () => void, delay: number | null): void {
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (delay === null) return;
    const interval = window.setInterval(() => callbackRef.current(), delay);
    return () => window.clearInterval(interval);
  }, [delay]);
}

