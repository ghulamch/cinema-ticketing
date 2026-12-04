"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { useLang } from "@/lib/i18n";

function PromoDetailContent() {
  const params = useParams();
  const router = useRouter();
  const { lang, localePath } = useLang();
  const isId = lang === "id";

  const [promo, setPromo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openDesc, setOpenDesc] = useState(true);
  const [openTerms, setOpenTerms] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/promos")
      .then((r) => r.json())
      .then((data) => {
        if (active && data.success) {
          const found = (data.promos || []).find((p) => String(p.id) === String(params?.id));
          setPromo(found || null);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params?.id]);

  function handleCopy() {
    if (!promo?.code) return;
    navigator.clipboard?.writeText(promo.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-white via-[#F5FAFB] to-[#E6F4F6] text-slate-900">
      <SiteHeader />

      <main className="mx-auto max-w-3xl px-4 sm:px-6 pt-8 pb-24 space-y-5">
        {/* Breadcrumb */}
        <div className="text-xs text-slate-500 truncate">
          <Link href={localePath("/")} className="hover:underline">
            {isId ? "Beranda" : "Home"}
          </Link>{" "}
          /{" "}
          <Link href={localePath("/promo")} className="hover:underline">
            Promo
          </Link>{" "}
          / <strong className="text-slate-800">{promo?.title || "..."}</strong>
        </div>

        {/* Back Button */}
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-slate-200/70 text-slate-700 transition"
          aria-label="Kembali"
        >
          ←
        </button>

        {loading ? (
          <div className="space-y-4">
            <div className="aspect-[16/9] w-full rounded-2xl bg-white/80 border border-slate-200 animate-pulse" />
            <div className="h-8 w-2/3 rounded-lg bg-white/80 animate-pulse" />
          </div>
        ) : !promo ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-3">
            <p className="text-sm font-bold text-slate-800">
              {isId ? "Promo tidak ditemukan" : "Promo not found"}
            </p>
            <Link
              href={localePath("/promo")}
              className="inline-block rounded-full bg-slate-900 px-5 py-2 text-xs font-bold text-white"
            >
              {isId ? "Kembali ke Daftar Promo" : "Back to Promos"}
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Wide Banner Image */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-900 shadow-sm">
              <div className="aspect-[16/9] w-full">
                {promo.image_url ? (
                  <img
                    src={promo.image_url}
                    alt={promo.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-[#0E8A78] to-slate-900 p-8 flex flex-col justify-end text-white">
                    <span className="text-sm font-bold text-amber-300">{promo.discount_label}</span>
                    <h2 className="text-2xl font-extrabold">{promo.title}</h2>
                  </div>
                )}
              </div>
            </div>

            {/* Title & Validity */}
            <div className="space-y-2 pb-4 border-b border-slate-200/80">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 uppercase tracking-tight">
                {promo.title}
              </h1>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-xs text-slate-500">
                  <i className="fi fi-rr-clock text-sm leading-none" aria-hidden="true" />
                  <span>
                    {isId ? "Berlaku hingga" : "Valid until"}{" "}
                    <strong className="text-slate-800">{promo.valid_until || "31 Desember 2026"}</strong>
                  </span>
                </p>

                {promo.code && (
                  <div className="flex items-center gap-2 rounded-full bg-slate-900 text-white pl-4 pr-1.5 py-1">
                    <span className="text-xs font-extrabold tracking-widest">{promo.code}</span>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="rounded-full bg-amber-400 px-3 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300 transition"
                    >
                      {copied ? (isId ? "Tersalin!" : "Copied!") : isId ? "Salin Kode" : "Copy Code"}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Accordion: Deskripsi */}
            <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-2xs">
              <button
                type="button"
                onClick={() => setOpenDesc((v) => !v)}
                className="w-full px-5 py-4 flex items-center justify-between text-left text-sm font-bold text-slate-900 hover:bg-slate-50/70 transition"
              >
                <span>{isId ? "Deskripsi" : "Description"}</span>
                <span className="text-xs text-slate-400">{openDesc ? "▲" : "▼"}</span>
              </button>
              {openDesc && (
                <div className="px-5 pb-4 pt-1 text-xs sm:text-[13px] text-slate-600 leading-relaxed border-t border-slate-100">
                  {promo.description || promo.subtitle || "-"}
                </div>
              )}
            </div>

            {/* Accordion: Syarat & Ketentuan */}
            <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-2xs">
              <button
                type="button"
                onClick={() => setOpenTerms((v) => !v)}
                className="w-full px-5 py-4 flex items-center justify-between text-left text-sm font-bold text-slate-900 hover:bg-slate-50/70 transition"
              >
                <span>{isId ? "Syarat & Ketentuan" : "Terms & Conditions"}</span>
                <span className="text-xs text-slate-400">{openTerms ? "▲" : "▼"}</span>
              </button>
              {openTerms && (
                <div className="px-5 pb-4 pt-1 text-xs sm:text-[13px] text-slate-600 leading-relaxed border-t border-slate-100">
                  {promo.terms || "-"}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function PromoDetailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gradient-to-br from-white via-[#F5FAFB] to-[#E6F4F6]" />}>
      <PromoDetailContent />
    </Suspense>
  );
}
