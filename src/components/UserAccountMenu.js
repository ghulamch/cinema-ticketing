"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";

function getInitials(name, fallback = "U") {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function UserAccountMenu({ user, pointsBalance = 0, showPointsPill = true }) {
  const router = useRouter();
  const { lang, localePath } = useLang();
  const isId = lang === "id";
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  if (!user) return null;

  const displayName = user.fullName || user.name || user.email || "Member";
  const initials = getInitials(displayName, "M");
  const formattedPoints = `Rp${Number(pointsBalance || 0).toLocaleString("id-ID")}`;

  const handleLogout = async () => {
    setOpen(false);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    if (typeof window !== "undefined") {
      localStorage.removeItem("cinepolos_user");
      localStorage.removeItem("mtixx_user");
    }
    router.push(localePath("/"));
    router.refresh();
  };

  return (
    <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
      {showPointsPill && (
        <Link
          href={localePath("/profil")}
          className="inline-flex items-center gap-1 rounded-full border border-[#D94E32]/30 bg-[#D94E32]/8 px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-bold text-[#D94E32] hover:bg-[#D94E32]/15 transition whitespace-nowrap shrink-0"
          title={isId ? "Saldo Poin Saya (1 Poin = Rp1)" : "My Points Balance"}
        >
          <span className="hidden sm:inline">{isId ? "Poin Saya:" : "My Points:"}</span>
          <span className="sm:hidden">{isId ? "Poin" : "Pts"}</span>
          <span className="tabular-nums">{formattedPoints}</span>
        </Link>
      )}

      <div ref={menuRef} className="relative shrink-0">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[#141414] text-[11px] sm:text-xs font-extrabold tracking-wide text-white shadow-2xs hover:bg-[#D94E32] transition cursor-pointer shrink-0"
          aria-label="Menu Akun"
          aria-expanded={open}
          title={displayName}
        >
          {initials}
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-stone-200 bg-white shadow-xl overflow-hidden z-50">
            <div className="px-4 py-3 bg-[#FDF8F3] border-b border-stone-200/80 space-y-0.5">
              <p className="text-xs font-extrabold text-[#141414] truncate">{displayName}</p>
              {user.email && (
                <p className="text-[11px] text-stone-500 truncate">{user.email}</p>
              )}
              <p className="text-[11px] font-bold text-[#D94E32] pt-0.5 tabular-nums">
                {isId ? "Poin Saya:" : "Points:"} {formattedPoints}
              </p>
            </div>

            <Link
              href={localePath("/profil")}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 hover:text-[#141414] border-b border-stone-100 transition"
            >
              <span>{isId ? "Profil Saya" : "My Profile"}</span>
            </Link>

            <Link
              href={localePath("/pesanan")}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 hover:text-[#141414] border-b border-stone-100 transition"
            >
              <span>{isId ? "Pesanan Saya" : "My Bookings"}</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full text-left flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            >
              <span>{isId ? "Keluar (Logout)" : "Logout"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
