import { useCallback, useEffect, useRef } from 'react';

/** Calls fn at most once per animation frame with the latest arguments. */
export function useRafThrottle<A extends unknown[]>(fn: (...a: A) => void): (...a: A) => void {
  const frame = useRef(0);
  const args = useRef<A | null>(null);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  return useCallback((...a: A) => {
    args.current = a;
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      if (args.current) fnRef.current(...args.current);
    });
  }, []);
}
