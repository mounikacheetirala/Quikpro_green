import { useEffect, useRef } from "react";

export function useEventListener<K extends keyof WindowEventMap>(
  type: K,
  listener: (event: WindowEventMap[K]) => void,
  options?: boolean | AddEventListenerOptions,
): void {
  const listenerRef = useRef(listener);

  useEffect(() => {
    listenerRef.current = listener;
  }, [listener]);

  useEffect(() => {
    const handleEvent = (event: WindowEventMap[K]) => listenerRef.current(event);
    window.addEventListener(type, handleEvent, options);
    return () => window.removeEventListener(type, handleEvent, options);
  }, [options, type]);
}

