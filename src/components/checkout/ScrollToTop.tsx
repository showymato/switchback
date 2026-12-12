"use client";

import { useEffect } from "react";

/**
 * Reserving redirects here from a server action, which keeps the scroll position of
 * the (long) vehicle page. Start checkout at the top so the steps and summary show.
 */
export function ScrollToTop() {
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);
  return null;
}
