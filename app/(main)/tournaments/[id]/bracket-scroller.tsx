"use client";

import { useEffect, useRef } from "react";

/** 대진표가 화면보다 넓으면 가로로 밀어 보게 하고, 처음에는 결승과 트로피가 보이도록 가운데로 맞춘다. */
export function BracketScroller({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (el && el.scrollWidth > el.clientWidth) {
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    }
  }, []);

  return (
    <div ref={ref} className="overflow-x-auto pb-2">
      {children}
    </div>
  );
}
