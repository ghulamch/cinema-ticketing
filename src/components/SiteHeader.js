"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";

export function SiteHeader({
  selectedCity,
  onCityChange,
  cities = [],
  onOpenPromo,
  transparentAtTop = false,
}) {
  const router = useRouter();
  const { lang, setLang, t } = useLang();
  const [currentUser, setCurrentUser] = useState(null);
  const [cityOpen, setCityOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const cityRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (cityRef.current && !cityRef.current.contains(e.target)) {
        setCityOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = localStorage.getItem("cinepolos_user") || localStorage.getItem("mtixx_user");
    if (raw) {
      try {
        setCurrentUser(JSON.parse(raw));
      } catch {
        // Ignore
      }
    }
  }, []);

  useEffect(() => {
    if (!transparentAtTop) return;
    const onScroll = () => setIsScrolled(window.scrollY > 15);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [transparentAtTop]);

  const handleLogout = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("cinepolos_user");
      localStorage.removeItem("mtixx_user");
    }
    setCurrentUser(null);
    setProfileOpen(false);
    router.push("/");
  };

  const cityList = cities.length > 0 ? cities : [selectedCity || "JABODETABEK"];

  return (
    <header
      className={`w-full z-40 transition-all duration-300 ${
        transparentAtTop
          ? isScrolled
            ? "fixed top-0 left-0 right-0 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-[0_4px_25px_rgba(0,0,0,0.06)] py-2.5"
            : "fixed top-0 left-0 right-0 bg-transparent border-b border-transparent py-3 sm:py-3.5"
          : "sticky top-0 bg-white/95 backdrop-blur-md border-b border-slate-200/80 py-3"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6">
        {/* Left: Cinépolos Logo + City Selector Pill */}
        <div className="flex w-full sm:w-auto items-center justify-between sm:justify-start gap-3">
          <Link href="/" className="flex items-baseline gap-1" aria-label="Cinépolos Beranda">
            <span className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Ciné<span style={{ color: "#D97706" }}>polos</span>
            </span>
          </Link>

          {selectedCity && (
            <div ref={cityRef} className="relative">
              <button
                type="button"
                onClick={() => setCityOpen((prev) => !prev)}
                className="flex items-center gap-1.5 rounded-full border border-slate-300/70 bg-white/85 backdrop-blur-xs px-3 py-1 text-[11px] font-semibold text-slate-800 hover:bg-white shadow-2xs transition"
                aria-expanded={cityOpen}
              >
                <svg className="h-3 w-3 text-slate-500" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>{selectedCity}</span>
                <span className="text-[9px] text-slate-400">▼</span>
              </button>

              {cityOpen && (
                <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-1.5 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg z-50">
                  {cityList.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        if (onCityChange) onCityChange(c);
                        if (typeof window !== "undefined") {
                          localStorage.setItem("cinepolos_city", c);
                        }
                        setCityOpen(false);
                      }}
                      className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold ${
                        selectedCity === c
                          ? "bg-amber-50 text-amber-900 font-bold"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Desktop Navigation */}
        <div className="hidden sm:flex items-center gap-4">
          <div className="inline-flex items-center rounded-full border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setLang("id")}
              className={`px-2 py-0.5 rounded-full transition ${
                lang === "id" ? "bg-[#18181B] text-white" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`px-2 py-0.5 rounded-full transition ${
                lang === "en" ? "bg-[#18181B] text-white" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              EN
            </button>
          </div>

          {currentUser && (
            <Link
              href="/pesanan"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900"
            >
              <i className="fi fi-rr-receipt text-sm text-slate-600 leading-none" aria-hidden="true" />
              <span>{t.myOrders}</span>
            </Link>
          )}

          {onOpenPromo && (
            <button
              type="button"
              onClick={onOpenPromo}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              <i className="fi fi-rr-badge-percent text-sm text-slate-500 leading-none" aria-hidden="true" />
              <span>{t.promo}</span>
            </button>
          )}

          {currentUser ? (
            <div ref={profileRef} className="relative pl-2 border-l border-slate-200">
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                className="flex items-center justify-center w-8 h-8 rounded-full border border-slate-300 bg-white text-slate-700 hover:border-slate-500 transition"
                aria-label="Menu Profil"
              >
                <i className="fi fi-rr-user text-sm leading-none" aria-hidden="true" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden z-50">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-slate-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {(currentUser.fullName || "CP")
                          .split(" ")
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join("")
                          .toUpperCase()}
                      </div>
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {currentUser.fullName || currentUser.phoneNumber}
                      </span>
                    </div>
                    <Link
                      href="/profil"
                      onClick={() => setProfileOpen(false)}
                      className="text-slate-500 hover:text-slate-800 p-1 rounded-lg hover:bg-slate-200/60 transition shrink-0"
                      title="Edit Profil"
                    >
                      <i className="fi fi-rr-settings text-sm leading-none" aria-hidden="true" />
                    </Link>
                  </div>

                  <Link
                    href="/profil"
                    onClick={() => setProfileOpen(false)}
                    className="w-full px-4 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 border-b border-slate-100"
                  >
                    <i className="fi fi-rr-user text-sm text-slate-500" aria-hidden="true" />
                    <span>{t.profile}</span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full px-4 py-2.5 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2.5"
                  >
                    <i className="fi fi-rr-sign-out-alt text-sm" aria-hidden="true" />
                    <span>{t.logout}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Link href="/login" className="text-xs font-semibold text-slate-700 hover:text-slate-900 px-2 py-1">
                {t.login}
              </Link>
              <Link
                href="/register"
                className="rounded-full bg-[#D97706] px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#B45309] transition active:scale-95"
              >
                {t.register}
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
