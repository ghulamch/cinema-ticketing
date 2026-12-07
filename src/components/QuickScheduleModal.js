"use client";

import { useState } from "react";

const PRESET_TIMES = ["10:00", "12:15", "14:30", "16:45", "19:00", "21:15", "22:30"];

function addMinutes(timeStr, mins) {
  const [h, m] = timeStr.split(":").map(Number);
  const total = h * 60 + m + mins;
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function QuickScheduleModal({
  movie,
  studios = [],
  selectedDate,
  repeatDays = 1,
  onClose,
  onSaved,
  showToast,
}) {
  const [studioId, setStudioId] = useState(studios[0]?.id || "");
  const [selectedTimes, setSelectedTimes] = useState(["09:00", "13:00", "17:00"]);
  const [price, setPrice] = useState(Number(movie?.base_price || 45000));
  const [days, setDays] = useState(repeatDays);
  const [saving, setSaving] = useState(false);

  if (!movie) return null;

  const duration = Number(movie.duration_minutes || 120);

  function toggleTime(t) {
    setSelectedTimes((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t].sort()
    );
  }

  function autoFillDay() {
    const slots = [];
    let cursor = 10 * 60; // 10:00
    const endOfDay = 22 * 60 + 30;
    while (cursor + duration <= endOfDay) {
      const hh = String(Math.floor(cursor / 60)).padStart(2, "0");
      const mm = String(cursor % 60).padStart(2, "0");
      slots.push(`${hh}:${mm}`);
      cursor += duration + 15; // 15 min studio buffer
    }
    setSelectedTimes(slots);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!studioId) {
      showToast?.("warning", "Pilih Studio", "Pilih studio terlebih dahulu.");
      return;
    }
    if (selectedTimes.length === 0) {
      showToast?.("warning", "Pilih Jam", "Pilih minimal 1 jam tayang.");
      return;
    }
    setSaving(true);
    let successCount = 0;
    try {
      for (const time of selectedTimes) {
        const res = await fetch("/api/admin/slots", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            spaceId: movie.id,
            roomId: Number(studioId),
            slotDate: selectedDate,
            startTime: time,
            endTime: addMinutes(time, duration),
            basePrice: Number(price || 45000),
            repeatDays: days,
          }),
        });
        const data = await res.json();
        if (data.success) successCount++;
      }
      if (successCount > 0) {
        showToast?.("success", "Sesi Disimpan", `${successCount} sesi waktu berhasil ditambahkan.`);
        onSaved?.();
        onClose?.();
      } else {
        showToast?.("error", "Gagal", "Tidak ada sesi waktu yang berhasil disimpan.");
      }
    } catch {
      showToast?.("error", "Error", "Terjadi kesalahan jaringan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-white p-6 space-y-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--brand-primary-dark)]">
              Quick-Add Jadwal Tayang
            </span>
            <h3 className="text-lg font-extrabold text-zinc-900">{movie.title}</h3>
            <p className="text-xs text-zinc-500">
              Durasi {duration} menit (+ 15 menit jeda studio) • Tanggal {selectedDate}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-zinc-700">
            ✕
          </button>
        </div>

        {/* Pilih Studio */}
        <div>
          <label className="block text-[11px] font-semibold text-zinc-600 mb-1.5">Pilih Studio</label>
          <div className="flex flex-wrap gap-2">
            {studios.map((st) => {
              const active = Number(studioId) === Number(st.id);
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStudioId(st.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold border transition ${
                    active
                      ? "bg-[var(--brand-primary-dark)] text-white border-[var(--brand-primary-dark)]"
                      : "bg-zinc-50 text-zinc-700 border-zinc-200 hover:border-zinc-300"
                  }`}
                >
                  {st.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pilih Jam Tayang */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[11px] font-semibold text-zinc-600">Pilih Jam Tayang</label>
            <button
              type="button"
              onClick={autoFillDay}
              className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100 transition"
            >
              ⚡ Isi Otomatis Seharian
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {Array.from(new Set([...PRESET_TIMES, ...selectedTimes]))
              .sort()
              .map((t) => {
                const active = selectedTimes.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTime(t)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold border tabular-nums transition ${
                      active
                        ? "bg-zinc-900 text-white border-zinc-900"
                        : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300"
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
          </div>
        </div>

        {/* Harga & Durasi Hari */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Harga Tiket (Rp)</label>
            <input
              type="number"
              min={0}
              step={5000}
              value={price}
              onChange={(e) => setPrice(Number(e.target.value || 0))}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-zinc-600 mb-1">Terapkan Untuk</label>
            <div className="flex gap-1">
              {[1, 3, 7, 14].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`flex-1 rounded-xl py-2 text-[11px] font-bold border transition ${
                    days === d
                      ? "bg-[var(--brand-primary-dark)] text-white border-[var(--brand-primary-dark)]"
                      : "bg-zinc-50 text-zinc-700 border-zinc-200"
                  }`}
                >
                  {d}H
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-600"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[var(--brand-primary-dark)] px-5 py-2 text-xs font-bold text-white hover:bg-[var(--brand-primary-darker)] disabled:opacity-50"
          >
            {saving ? "Menyimpan..." : `Simpan (${selectedTimes.length} Sesi)`}
          </button>
        </div>
      </form>
    </div>
  );
}
