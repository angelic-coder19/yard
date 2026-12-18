"use client";
// Phones: the header hides on scroll down and returns after scrolling up 8px+ (MOBILE.md §4.1).
// It flips html[data-hdr], which also moves anything pinned under it (.stick-under-header).
import { useEffect } from "react";

export function HeaderScroll() {
  useEffect(() => {
    const html = document.documentElement;
    const phone = window.matchMedia("(max-width: 767px)");
    let lastY = window.scrollY, upFrom = window.scrollY, ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY;
      if (!phone.matches || y < 56) { delete html.dataset.hdr; upFrom = y; }
      else if (y > lastY) { html.dataset.hdr = "hidden"; upFrom = y; }
      else if (upFrom - y >= 8) delete html.dataset.hdr;
      lastY = y;
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); delete html.dataset.hdr; };
  }, []);
  return null;
}
