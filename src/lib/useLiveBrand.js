"use client";

import { useEffect, useState } from "react";
import { BRAND } from "@/lib/brand";

/**
 * Keeps brand and footer metadata synchronized with `/api/brand` and live admin updates.
 */
export function useLiveBrand() {
  const [brand, setBrand] = useState(BRAND);

  useEffect(() => {
    let active = true;

    const sync = () => {
      fetch("/api/brand", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => {
          if (active && d?.success && d.brand) {
            setBrand((prev) => ({ ...prev, ...d.brand }));
          }
        })
        .catch(() => {});
    };

    sync();

    const onUpdated = (e) => {
      if (e?.detail && typeof e.detail === "object") {
        setBrand((prev) => ({ ...prev, ...e.detail }));
      } else {
        sync();
      }
    };

    window.addEventListener("cinepolos_brand_updated", onUpdated);
    return () => {
      active = false;
      window.removeEventListener("cinepolos_brand_updated", onUpdated);
    };
  }, []);

  return brand;
}
