"use client";

import { useEffect, useState } from "react";

export function AdminBrandTab({ showToast }) {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/brand")
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.brand) setForm(d.brand);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/brand", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        showToast?.("success", "Branding Disimpan", "Perubahan disimpan ke src/config/brand.json.");
      } else {
        showToast?.("error", "Gagal", data.error || "Gagal menyimpan branding.");
      }
    } catch {
      showToast?.("error", "Error", "Terjadi kesalahan jaringan.");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !form) {
    return (
      <div className="rounded-2xl bg-white border border-zinc-200 p-8 text-center text-xs text-zinc-500">
        Memuat pengaturan branding...
      </div>
    );
  }

  const fields = [
    { key: "brandName", label: "Nama Brand Lengkap", placeholder: "Cinépolos" },
    { key: "brandPrefix", label: "Awalan Logo", placeholder: "Ciné" },
    { key: "brandAccent", label: "Akhiran Logo (Berwarna)", placeholder: "polos" },
    { key: "brandShort", label: "Nama Singkat", placeholder: "c.polos" },
    { key: "snackBrand", label: "Nama Brand F&B", placeholder: "c.snack" },
    { key: "myAccountLabel", label: "Label Halaman Akun", placeholder: "My c.polos" },
    { key: "taglineId", label: "Tagline Hero (ID)", placeholder: "Nonton Polos, Sensasi Seru" },
    { key: "taglineEn", label: "Tagline Hero (EN)", placeholder: "Pure Cinema, Real Thrills" },
    { key: "footerTaglineId", label: "Tagline Footer (ID)", placeholder: "Nonton Polos Tanpa Modus" },
    { key: "footerTaglineEn", label: "Tagline Footer (EN)", placeholder: "Pure Cinema, No Gimmicks" },
    { key: "accentColor", label: "Warna Aksen (Hex)", placeholder: "#D97706" },
    { key: "primaryTeal", label: "Warna Utama (Hex)", placeholder: "#0E8A78" },
  ];

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-900">Pengaturan Branding</h2>
          <p className="text-xs text-zinc-500">
            Ubah nama brand, tagline, dan warna di sini.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-zinc-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-50 transition self-start sm:self-auto"
        >
          {saving ? "Menyimpan..." : "Simpan Branding"}
        </button>
      </div>

      {/* Live Logo Preview */}
      <div className="rounded-2xl bg-white border border-zinc-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
            Preview Logo &amp; Warna
          </span>
          <span className="text-2xl font-bold tracking-tight text-slate-900">
            {form.brandPrefix}
            <span style={{ color: form.accentColor }}>{form.brandAccent}</span>
          </span>
          <div className="mt-2.5 flex items-center gap-2">
            <span
              className="rounded-full px-3 py-1 text-[11px] font-bold text-white"
              style={{ backgroundColor: form.primaryTeal }}
            >
              Tombol Utama
            </span>
            <span
              className="rounded-full px-3 py-1 text-[11px] font-bold text-white"
              style={{ backgroundColor: form.accentColor }}
            >
              Aksen Promo
            </span>
          </div>
        </div>
        <div className="sm:text-right text-xs text-zinc-500">
          <p className="font-semibold text-zinc-800">{form.taglineId}</p>
          <p>{form.footerTaglineId}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-zinc-200 p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {fields.map((f) => {
          const isColor = f.key === "accentColor" || f.key === "primaryTeal";
          return (
            <div key={f.key}>
              <label className="block text-[11px] font-semibold text-zinc-600 mb-1">{f.label}</label>
              {isColor ? (
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={/^#[0-9A-Fa-f]{6}$/.test(form[f.key] || "") ? form[f.key] : "#000000"}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value.toUpperCase() })}
                    className="h-9 w-12 cursor-pointer rounded-lg border border-zinc-300 bg-white p-0.5 shrink-0"
                    title={`Pilih ${f.label}`}
                  />
                  <input
                    type="text"
                    value={form[f.key] || ""}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    placeholder={f.placeholder}
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs font-mono text-zinc-900 focus:border-zinc-900 focus:outline-none"
                  />
                </div>
              ) : (
                <input
                  type="text"
                  value={form[f.key] || ""}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  placeholder={f.placeholder}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none"
                />
              )}
            </div>
          );
        })}
      </div>
    </form>
  );
}
