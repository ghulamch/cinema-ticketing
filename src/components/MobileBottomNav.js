"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";

export function MobileBottomNav({ active = "home" }) {
  const router = useRouter();
  const { t, localePath } = useLang();
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
    if (raw) {
      try {
        setCurrentUser(JSON.parse(raw));
      } catch {
        setCurrentUser(null);
      }
    }
  }, []);

  const itemClass = (key) =>
    `flex flex-col items-center justify-center gap-1 py-1 transition ${
      active === key ? "text-[var(--brand-primary)]" : "text-slate-600 hover:text-slate-900"
    }`;

  return (
    <nav
      aria-label="Navigasi Mobile"
      className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]"
    >
      <div className="grid grid-cols-4 items-center text-[10px] font-semibold">
        <button
          type="button"
          onClick={() => router.push(localePath("/"))}
          className={itemClass("home")}
        >
          <i className="fi fi-rr-home text-lg leading-none" aria-hidden="true" />
          <span>{t.home}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            router.push(currentUser ? localePath("/pesanan") : localePath("/login"))
          }
          className={itemClass("pesanan")}
        >
          <i className="fi fi-rr-receipt text-lg leading-none" aria-hidden="true" />
          <span>{t.myOrders}</span>
        </button>

        <button
          type="button"
          onClick={() => router.push(localePath("/promo"))}
          className={itemClass("promo")}
        >
          <i className="fi fi-rr-badge-percent text-lg leading-none" aria-hidden="true" />
          <span>{t.promo}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            router.push(currentUser ? localePath("/profil") : localePath("/login"))
          }
          className={itemClass("profil")}
        >
          <i className="fi fi-rr-circle-user text-lg leading-none" aria-hidden="true" />
          <span>{currentUser ? t.myAccount : t.login}</span>
        </button>
      </div>
    </nav>
  );
}
