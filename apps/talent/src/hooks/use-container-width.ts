"use client";

import { useState, useEffect, useRef, type RefObject } from "react";

export type Breakpoint = "mobile" | "tablet" | "desktop";

interface UseContainerWidthResult {
  ref: RefObject<HTMLDivElement | null>;
  breakpoint: Breakpoint;
  width: number;
}

/**
 * Custom hook using ResizeObserver to detect container breakpoints.
 * - mobile: < 400px
 * - tablet: 400-550px
 * - desktop: > 550px
 */
export function useContainerWidth(): UseContainerWidthResult {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [breakpoint, setBreakpoint] = useState<Breakpoint>("desktop");

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const updateWidth = (w: number) => {
      setWidth(w);
      if (w < 400) {
        setBreakpoint("mobile");
      } else if (w <= 550) {
        setBreakpoint("tablet");
      } else {
        setBreakpoint("desktop");
      }
    };

    // Initial measurement
    updateWidth(element.offsetWidth);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        updateWidth(w);
      }
    });

    resizeObserver.observe(element);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  return { ref, breakpoint, width };
}
