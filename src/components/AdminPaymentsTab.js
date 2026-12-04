"use client";

import { useEffect, useState } from "react";

const EMPTY_FORM = {
  id: null,
  name: "",
  category: "E-Wallet",
  description: "",
  is_active: true,
};

export function AdminPaymentsTab({ showToast }) {
  const [methods, setMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function loadMethods() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/payment-methods");
      const data = await res.json();
      if (data.success) setMethods(data.paymentMethods || []);
    } catch {
      showToast?.("error", "Gagal Memuat", "Tidak dapat memuat metode pembayaran.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMethods();
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/payment-methods", {
        method: form.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data.success) {
        showToast?.("success", "Berhasil", form.id ? "Metode diperbarui." : "Metode ditambahkan.");
        setModalOpen(false);
        loadMethods();
      } else {
        showToast?.("error", "Gagal", data.error || "Gagal menyimpan.");
      }
    } catch {
      showToast?.("error", "Error", "Terjadi kesalahan jaringan.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(m) {
    try {
      const res = await fetch("/api/admin/payment-methods", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...m, is_active: !m.is_active }),
      });
      const data = await res.json();
      if (data.success) loadMethods();
    } catch {}
  }

  async function handleDelete(id) {
    if (!confirm("Hapus metode pembayaran ini?")) return;
    try {
      const res = await fetch(`/api/admin/payment-methods?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        showToast?.("success", "Terhapus", "Metode pembayaran dihapus.");
        loadMethods();
      }
    } catch {}
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-900">Metode Pembayaran</h2>
          <p className="text-xs text-zinc-500">
            Atur daftar metode pembayaran yang muncul saat pelanggan checkout tiket.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm(EMPTY_FORM);
            setModalOpen(true);
          }}
          className="rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-zinc-800 transition self-start sm:self-auto"
        >
          + Tambah Metode
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl bg-white border border-zinc-200 p-8 text-center text-xs text-zinc-500">
          Memuat metode pembayaran...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {methods.map((m) => (
            <div
              key={m.id}
              className="rounded-2xl bg-white border border-zinc-200 p-4 flex flex-col justify-between gap-3 shadow-2xs"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[10px] font-bold text-zinc-700">
                    {m.category}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleActive(m)}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      m.is_active ? "bg-emerald-100 text-emerald-800" : "bg-zinc-200 text-zinc-600"
                    }`}
                  >
                    {m.is_active ? "Aktif" : "Nonaktif"}
                  </button>
                </div>
                <h3 className="text-sm font-bold text-zinc-900">{m.name}</h3>
                {m.description && <p className="text-xs text-zinc-500">{m.description}</p>}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => {
                    setForm({
                      id: m.id,
                      name: m.name,
                      category: m.category || "E-Wallet",
                      description: m.description || "",
                      is_active: m.is_active !== false,
                    });
                    setModalOpen(true);
                  }}
                  className="rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(m.id)}
                  className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50"
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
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
            className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-zinc-900">
                {form.id ? "Edit Metode Pembayaran" : "Tambah Metode Pembayaran"}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-zinc-400">
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Nama Metode *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs"
                  placeholder="Contoh: Dana / ShopeePay / BRI VA"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Kategori</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs bg-white"
                >
                  <option value="QRIS">QRIS</option>
                  <option value="E-Wallet">E-Wallet</option>
                  <option value="Virtual Account">Virtual Account</option>
                  <option value="Kartu Kredit/Debit">Kartu Kredit/Debit</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Keterangan</label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs"
                  placeholder="Keterangan singkat untuk pelanggan"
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
                className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

