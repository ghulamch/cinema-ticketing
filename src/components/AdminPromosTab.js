"use client";

import { useEffect, useState } from "react";
import { convertToWebpFile } from "@/lib/webp-upload";
import PaginationBar from "@/components/PaginationBar";

const EMPTY_FORM = {
  id: null,
  title: "",
  subtitle: "",
  description: "",
  code: "",
  discount_label: "",
  category: "Tiket",
  image_url: "",
  valid_until: "",
  terms: "",
  target_space_ids: [],
  target_payment_methods: [],
  min_tickets: 1,
  min_spend: 0,
  discount_type: "fixed",
  discount_value: 0,
  is_active: true,
};

function parseJsonArray(val, fallback = []) {
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function AdminPromosTab({ showToast, movies: propMovies = [] }) {
  const [promos, setPromos] = useState([]);
  const [fetchedMovies, setFetchedMovies] = useState([]);
  const rawMovies = propMovies.length > 0 ? propMovies : fetchedMovies;
  const movies = rawMovies.filter(
    (m) => !m.status || m.status === "NOW_SHOWING" || m.status === "ADVANCE"
  );
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [promoPage, setPromoPage] = useState(1);
  const promoPageSize = 20;
  const paginatedPromos = promos.slice((promoPage - 1) * promoPageSize, promoPage * promoPageSize);

  async function loadPromos() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/promos");
      const data = await res.json();
      if (data.success) {
        setPromos(data.promos || []);
      }
    } catch {
      showToast?.("error", "Gagal Memuat", "Tidak dapat memuat daftar promo.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPromos();
    if (propMovies.length === 0) {
      fetch("/api/spaces")
        .then((r) => r.json())
        .then((d) => {
          if (d.success && d.data) {
            const all = [...(d.data.availableSpaces || []), ...(d.data.comingSoonSpaces || [])];
            setFetchedMovies(all);
          }
        })
        .catch(() => {});
    }
    fetch("/api/admin/payment-methods")
      .then((r) => r.json())
      .then((d) => {
        if (d.paymentMethods) setPaymentMethods(d.paymentMethods);
      })
      .catch(() => {});
  }, []);

  function openCreate() {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(promo) {
    setForm({
      id: promo.id,
      title: promo.title || "",
      subtitle: promo.subtitle || "",
      description: promo.description || "",
      code: promo.code || "",
      discount_label: promo.discount_label || "",
      category: promo.category || "Tiket",
      image_url: promo.image_url || "",
      valid_until: promo.valid_until || "",
      terms: promo.terms || "",
      target_space_ids: parseJsonArray(promo.target_space_ids || promo.target_movie_ids, (promo.target_space_id || promo.target_movie_id) ? [Number(promo.target_space_id || promo.target_movie_id)] : []),
      target_payment_methods: parseJsonArray(promo.target_payment_methods, []),
      min_tickets: promo.min_tickets || 1,
      min_spend: promo.min_spend || 0,
      discount_type: promo.discount_type || "fixed",
      discount_value: promo.discount_value || 0,
      is_active: promo.is_active !== false,
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form.title.trim()) {
      showToast?.("error", "Validasi", "Judul promo wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      const method = form.id ? "PUT" : "POST";
      const res = await fetch("/api/admin/promos", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!data.success) {
        showToast?.("error", "Gagal", data.error || "Gagal menyimpan promo.");
      } else {
        showToast?.("success", "Berhasil", form.id ? "Promo diperbarui." : "Promo ditambahkan.");
        setModalOpen(false);
        loadPromos();
      }
    } catch {
      showToast?.("error", "Error", "Terjadi kesalahan jaringan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!confirm("Hapus promo ini?")) return;
    try {
      const res = await fetch(`/api/admin/promos?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        showToast?.("success", "Terhapus", "Promo berhasil dihapus.");
        loadPromos();
      }
    } catch {
      showToast?.("error", "Error", "Gagal menghapus promo.");
    }
  }

  async function toggleActive(promo) {
    try {
      const res = await fetch("/api/admin/promos", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...promo, is_active: !promo.is_active }),
      });
      const data = await res.json();
      if (data.success) {
        loadPromos();
      }
    } catch {}
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-900">Kelola Promo</h2>
          <p className="text-xs text-zinc-500">
            Tambah, ubah, atau nonaktifkan promo yang tampil di halaman Promo pelanggan.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-zinc-800 transition self-start sm:self-auto"
        >
          + Tambah Promo
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" aria-busy="true">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="rounded-2xl bg-white border border-zinc-200 p-4 space-y-3 animate-pulse">
              <div className="flex justify-between">
                <div className="h-4 w-16 rounded-full bg-zinc-200" />
                <div className="h-4 w-14 rounded-full bg-zinc-200" />
              </div>
              <div className="h-4 w-3/4 rounded bg-zinc-200" />
              <div className="h-3 w-1/2 rounded bg-zinc-100" />
              <div className="flex gap-2 pt-2">
                <div className="h-5 w-20 rounded bg-zinc-200" />
                <div className="h-5 w-16 rounded bg-zinc-100" />
              </div>
            </div>
          ))}
        </div>
      ) : promos.length === 0 ? (
        <div className="rounded-2xl bg-white border border-zinc-200 p-8 text-center text-xs text-zinc-500">
          Belum ada promo. Klik &quot;+ Tambah Promo&quot; untuk membuat promo baru.
        </div>
      ) : (
        <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {paginatedPromos.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl bg-white border border-zinc-200 p-4 flex flex-col justify-between gap-4 shadow-2xs"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-bold text-zinc-700">
                    {p.category || "Tiket"}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleActive(p)}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      p.is_active
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-zinc-200 text-zinc-600"
                    }`}
                  >
                    {p.is_active ? "Aktif" : "Nonaktif"}
                  </button>
                </div>

                <h3 className="text-sm font-bold text-zinc-900">{p.title}</h3>
                {p.subtitle && <p className="text-xs text-zinc-600">{p.subtitle}</p>}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {p.discount_label && (
                    <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                      {p.discount_label}
                    </span>
                  )}
                  {p.code && (
                    <span className="rounded bg-zinc-900 px-2 py-0.5 text-[10px] font-bold tracking-wider text-white">
                      {p.code}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-zinc-100 text-xs">
                <span className="text-[11px] text-zinc-400">
                  {p.valid_until ? `s/d ${p.valid_until}` : "Tanpa batas"}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
                    className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
          <PaginationBar
            page={promoPage}
            pageSize={promoPageSize}
            totalCount={promos.length}
            onPageChange={setPromoPage}
            label="promo"
          />
        </div>
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-zinc-900">
                {form.id ? "Edit Promo" : "Tambah Promo Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-700"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Judul Promo *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs"
                  placeholder="Contoh: Nonton Hemat Akhir Pekan"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Subjudul</label>
                <input
                  type="text"
                  value={form.subtitle}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs"
                  placeholder="Potongan langsung Rp 15.000"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Kode Promo</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs uppercase"
                    placeholder="MORAWEEKEND"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const prefix = (form.title || "MORA")
                        .replace(/[^a-zA-Z0-9]/g, "")
                        .slice(0, 5)
                        .toUpperCase() || "MORA";
                      const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
                      setForm({ ...form, code: `${prefix}${rand}` });
                    }}
                    className="shrink-0 rounded-xl bg-zinc-100 border border-zinc-300 px-2.5 py-2 text-[11px] font-bold text-zinc-700 hover:bg-zinc-200"
                  >
                    Auto
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Label Diskon</label>
                <input
                  type="text"
                  value={form.discount_label}
                  onChange={(e) => setForm({ ...form, discount_label: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs"
                  placeholder="Diskon Rp 15.000"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Kategori</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs bg-white"
                >
                  <option value="Tiket">Tiket</option>
                  <option value="F&B">F&amp;B</option>
                  <option value="Bank & E-Wallet">Bank &amp; E-Wallet</option>
                  <option value="Member">Member</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Berlaku Sampai</label>
                <input
                  type="text"
                  value={form.valid_until}
                  onChange={(e) => setForm({ ...form, valid_until: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs"
                  placeholder="31 Des 2026"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                  Berlaku Untuk Ruang Kerja (kosongkan = Semua Ruang)
                </label>
                <div className="max-h-28 overflow-y-auto rounded-xl border border-zinc-200 p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-zinc-50/50">
                  {movies.length === 0 ? (
                    <span className="text-xs text-zinc-400 col-span-2">Tidak ada ruang kerja ditemukan.</span>
                  ) : (
                    movies.map((m) => {
                      const checked = (form.target_space_ids || []).includes(Number(m.id));
                      return (
                        <label key={m.id} className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const current = form.target_space_ids || [];
                              const next = e.target.checked
                                ? [...current, Number(m.id)]
                                : current.filter((id) => id !== Number(m.id));
                              setForm({ ...form, target_space_ids: next });
                            }}
                          />
                          <span className="truncate">{m.title}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                  Berlaku Untuk Metode Pembayaran (kosongkan = Semua Metode)
                </label>
                <div className="max-h-28 overflow-y-auto rounded-xl border border-zinc-200 p-2.5 grid grid-cols-2 gap-1.5 bg-zinc-50/50">
                  {paymentMethods.map((pm) => {
                    const checked = form.target_payment_methods.includes(pm.name);
                    return (
                      <label key={pm.id} className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...form.target_payment_methods, pm.name]
                              : form.target_payment_methods.filter((n) => n !== pm.name);
                            setForm({ ...form, target_payment_methods: next });
                          }}
                        />
                        <span className="truncate">{pm.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                  Gambar Sampul Promo
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingImage}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingImage(true);
                      try {
                        const webpFile = await convertToWebpFile(file);
                        const fd = new FormData();
                        fd.append("file", webpFile);
                        const res = await fetch("/api/admin/promos/upload", { method: "POST", body: fd });
                        const data = await res.json();
                        if (data.success && data.url) {
                          setForm((prev) => ({ ...prev, image_url: data.url }));
                        } else {
                          showToast?.("error", "Upload Gagal", data.error || "Gagal unggah gambar.");
                        }
                      } catch {
                        showToast?.("error", "Upload Error", "Gagal unggah gambar.");
                      } finally {
                        setUploadingImage(false);
                      }
                    }}
                    className="text-xs text-zinc-600 file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-zinc-800"
                  />
                  {uploadingImage && <span className="text-[11px] text-zinc-500">Mengunggah...</span>}
                </div>
                {form.image_url && (
                  <img
                    src={form.image_url}
                    alt="Preview sampul"
                    className="mt-2 h-24 w-44 rounded-xl object-cover border border-zinc-200"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Minimal Tiket</label>
                <input
                  type="number"
                  min={1}
                  value={form.min_tickets}
                  onChange={(e) => setForm({ ...form, min_tickets: Number(e.target.value || 1) })}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Minimal Pembelanjaan (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={form.min_spend}
                  onChange={(e) => setForm({ ...form, min_spend: Number(e.target.value || 0) })}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs"
                  placeholder="0"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Tipe Diskon</label>
                <select
                  value={form.discount_type}
                  onChange={(e) => setForm({ ...form, discount_type: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs bg-white"
                >
                  <option value="fixed">Potongan Harga (Rp)</option>
                  <option value="percent">Diskon Persen (%)</option>
                  <option value="b1g1">Buy 1 Get 1 (Gratis 1 Tiket)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Nilai Diskon</label>
                <input
                  type="number"
                  min={0}
                  disabled={form.discount_type === "b1g1"}
                  value={form.discount_value}
                  onChange={(e) => setForm({ ...form, discount_value: Number(e.target.value || 0) })}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs disabled:bg-zinc-100"
                  placeholder="15000 atau 20"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Syarat &amp; Ketentuan</label>
                <textarea
                  rows={2}
                  value={form.terms}
                  onChange={(e) => setForm({ ...form, terms: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-600"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                {saving ? "Menyimpan..." : "Simpan Promo"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
