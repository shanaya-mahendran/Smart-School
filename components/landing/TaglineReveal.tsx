"use client";

import { useEffect, useRef } from "react";

export default function TaglineReveal({ text }: { text: string }) {
  const words = text.split(" ");
  const wordRefs = useRef<Array<HTMLSpanElement | null>>([]);

  useEffect(() => {
    const elements = wordRefs.current.filter(Boolean) as HTMLSpanElement[];
    if (elements.length === 0) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      elements.forEach((element) => element.setAttribute("data-active", "true"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute("data-active", "true");
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -35% 0px", threshold: 0.1 }
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  return (
    <p aria-label={text} className="heading-3 max-w-[680px] text-[#F5F1E8]">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, index) => (
          <span key={`${word}-${index}`}>
            <span
              ref={(element) => {
                wordRefs.current[index] = element;
              }}
              className="tagline-word inline-block"
            >
              {word}
            </span>
            {index < words.length - 1 ? " " : ""}
          </span>
        ))}
      </span>
    </p>
  );
}
