"use client";

import * as React from "react";

/**
 * Adds the reveal classes once per page. Pages get a one-time observer instead
 * of one client component per animated card.
 */
export function RevealObserver() {
  React.useEffect(() => {
    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    if (nodes.length === 0) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (reduceMotion || !("IntersectionObserver" in window)) {
      nodes.forEach((node) => {
        node.dataset.visible = "true";
      });
      return;
    }

    // Reveal anything already in view immediately so the fold does not flash.
    const viewportHeight = window.innerHeight || 0;
    const pending: Element[] = [];
    nodes.forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.top < viewportHeight && rect.bottom > 0) {
        node.dataset.visible = "true";
      } else {
        pending.push(node);
      }
    });

    if (pending.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          (entry.target as HTMLElement).dataset.visible = "true";
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );

    pending.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  return null;
}
