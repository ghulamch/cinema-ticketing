"use client";

import { useEffect } from "react";
import { computeBrandCssVars } from "@/lib/brand";

function applyBrandVars(brand) {
  if (!brand || typeof document === "undefined") return;
  const vars = computeBrandCssVars(brand);
  const root = document.documentElement;
  for (const [key, val] of Object.entries(vars)) {
    root.style.setProperty(key, val);
  }
}

export function BrandStyleSync() {
  useEffect(() => {
    let active = true;
    const syncFromApi = () => {
      fetch("/api/brand", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (active && d?.success && d.brand) {
            applyBrandVars(d.brand);
          }
        })
        .catch(() => {});
    };

    syncFromApi();

    const onUpdated = (e) => {
      if (e?.detail) applyBrandVars(e.detail);
      else syncFromApi();
    };
    window.addEventListener("cinepolos_brand_updated", onUpdated);
    return () => {
      active = false;
      window.removeEventListener("cinepolos_brand_updated", onUpdated);
    };
  }, []);

  return null;
}
