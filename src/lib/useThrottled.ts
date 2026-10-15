import { useEffect, useRef, useState } from "react";

/** The value at most every `ms` (the latest one wins), so fast changes such as streamed tokens do
 * not re-render on every change. Unlike debounce it keeps updating while changes go on. */
export function useThrottled<T>(value: T, ms: number): T {
  const [shown, setShown] = useState(value);
  const last = useRef(0);
  useEffect(() => {
    const wait = Math.max(0, last.current + ms - Date.now());
    const id = setTimeout(() => {
      last.current = Date.now();
      setShown(value);
    }, wait);
    return () => clearTimeout(id);
  }, [value, ms]);
  return shown;
}
