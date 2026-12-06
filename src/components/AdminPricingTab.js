"use client";

import { useEffect, useState } from "react";

function formatRp(n) {
  return "Rp" + Number(n || 0).toLocaleString("id-ID");
}

export function AdminPricingTab({ isAdmin, userRole, cinemaId, showToast }) {
  const [settings, setSettings] = useState({
    serviceFeePerTicket: 4000,
    holidayDates: [],
    weekendDays: [0, 6],
  });
  const [studios, setStudios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [savingStudioId, setSavingStudioId] = useState(null);
  const [newHoliday, setNewHoliday] = useState("");
  const [filterCinema, setFilterCinema] = useState("ALL");

  async function loadPricing() {
    setLoading(true);
    try {
      const targetCinema = !isAdmin && cinemaId ? cinemaId : "ALL";
      const res = await fetch(`/api/admin/pricing?cinemaId=${targetCinema}`);
      const data = await res.json();
      if (data.success) {
        if (data.settings) setSettings(data.settings);
        setStudios(data.studios || []);
      }
    } catch {
      showToast?.("error", "Gagal Memuat", "Tidak dapat memuat pengaturan harga.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPricing();
  }, [cinemaId, isAdmin]);

  async function saveGlobalSettings() {
    setSavingGlobal(true);
    try {
      const res = await fetch("/api/admin/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "GLOBAL",
          role: userRole,
          serviceFeePerTicket: settings.serviceFeePerTicket,
          holidayDates: settings.holidayDates,
          weekendDays: settings.weekendDays,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast?.("success", "Tersimpan", "Biaya layanan & aturan libur nasional disimpan.");
      } else {
        showToast?.("error", "Gagal", data.error || "Gagal menyimpan.");
      }
    } catch {
      showToast?.("error", "Error", "Terjadi kesalahan jaringan.");
    } finally {
      setSavingGlobal(false);
    }
  }

  async function saveStudioPricing(st) {
    setSavingStudioId(st.id);
    try {
      const res = await fetch("/api/admin/pricing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "STUDIO",
          studioId: st.id,
          weekdaySurcharge: st.weekday_surcharge,
          weekendSurcharge: st.weekend_surcharge,
          holidaySurcharge: st.holiday_surcharge,
          vipSurcharge: st.vip_surcharge,
          sweetboxSurcharge: st.sweetbox_surcharge,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast?.("success", "Harga Studio Disimpan", `${st.name} (${st.cinema_name}) diperbarui.`);
      } else {
        showToast?.("error", "Gagal", data.error || "Gagal menyimpan harga studio.");
      }
    } catch {
      showToast?.("error", "Error", "Terjadi kesalahan jaringan.");
    } finally {
      setSavingStudioId(null);
    }
  }

  const updateStudioField = (id, key, val) => {
    setStudios((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [key]: Number(val || 0) } : s))
    );
  };

  const uniqueCinemas = Array.from(
    new Map(studios.map((s) => [s.cinema_id, { id: s.cinema_id, name: s.cinema_name }])).values()
  );

  const visibleStudios =
    filterCinema === "ALL"
      ? studios
      : studios.filter((s) => String(s.cinema_id) === String(filterCinema));

  if (loading) {
    return (
      <div className="rounded-2xl bg-white border border-zinc-200 p-8 text-center text-xs text-zinc-500">
        Memuat pengaturan harga &amp; biaya layanan...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-zinc-900">Harga Tiket &amp; Biaya Layanan</h2>
        <p className="text-xs text-zinc-500">
          Atur tarif weekday, tambahan harga otomatis saat weekend/libur nasional per studio, serta biaya layanan per tiket.
        </p>
      </div>

      {isAdmin && (
        <div className="rounded-2xl bg-white border border-zinc-200 p-5 space-y-5 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-zinc-900">
                Pengaturan Global (Khusus Admin Master)
              </h3>
              <p className="text-[11px] text-zinc-500">
                Biaya layanan dikalikan jumlah tiket saat checkout. Tanggal libur nasional otomatis menambah tarif libur di semua cabang.
              </p>
            </div>
            <button
              type="button"
              disabled={savingGlobal}
              onClick={saveGlobalSettings}
              className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              {savingGlobal ? "Menyimpan..." : "Simpan Pengaturan Global"}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <label className="block text-[11px] font-semibold text-zinc-700">
                Biaya Layanan per Tiket (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={500}
                value={settings.serviceFeePerTicket}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    serviceFeePerTicket: Number(e.target.value || 0),
                  }))
                }
                className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs font-bold tabular-nums"
              />
              <p className="text-[11px] text-zinc-500">
                Contoh: Jika diisi 4.000 dan pelanggan beli 2 tiket, biaya layanan otomatis menjadi{" "}
                <strong>{formatRp(settings.serviceFeePerTicket * 2)}</strong>.
              </p>

              <div className="pt-2">
                <label className="block text-[11px] font-semibold text-zinc-700 mb-1.5">
                  Hari Weekend (Otomatis Tambah Tarif Weekend)
                </label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { day: 5, label: "Jumat" },
                    { day: 6, label: "Sabtu" },
                    { day: 0, label: "Minggu" },
                  ].map((d) => {
                    const checked = settings.weekendDays.includes(d.day);
                    return (
                      <label
                        key={d.day}
                        className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          checked
                            ? "bg-[var(--brand-primary-dark)] text-white border-[var(--brand-primary-dark)]"
                            : "bg-zinc-50 text-zinc-700 border-zinc-200"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="hidden"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...settings.weekendDays, d.day]
                              : settings.weekendDays.filter((x) => x !== d.day);
                            setSettings((prev) => ({ ...prev, weekendDays: next }));
                          }}
                        />
                        <span>{d.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-[11px] font-semibold text-zinc-700">
                Daftar Tanggal Libur Nasional
              </label>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={newHoliday}
                  onChange={(e) => setNewHoliday(e.target.value)}
                  className="flex-1 rounded-xl border border-zinc-300 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newHoliday || settings.holidayDates.includes(newHoliday)) return;
                    setSettings((prev) => ({
                      ...prev,
                      holidayDates: [...prev.holidayDates, newHoliday].sort(),
                    }));
                    setNewHoliday("");
                  }}
                  className="rounded-xl bg-[var(--brand-primary-dark)] px-3.5 py-2 text-xs font-bold text-white hover:bg-[var(--brand-primary-darker)]"
                >
                  + Tambah
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {settings.holidayDates.length === 0 ? (
                  <span className="text-[11px] text-zinc-400">Belum ada tanggal libur ditambahkan.</span>
                ) : (
                  settings.holidayDates.map((dt) => (
                    <span
                      key={dt}
                      className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold text-amber-900"
                    >
                      <span>{dt}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setSettings((prev) => ({
                            ...prev,
                            holidayDates: prev.holidayDates.filter((x) => x !== dt),
                          }))
                        }
                        className="text-amber-700 hover:text-red-600"
                      >
                        ×
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-zinc-200 p-5 space-y-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-zinc-900">
              Harga Per Cabang &amp; Per Studio
            </h3>
            <p className="text-[11px] text-zinc-500">
              Admin cabang dapat menyesuaikan nominal tambahan weekend/libur masing-masing studio, dan tetap dimonitor oleh Admin Master.
            </p>
          </div>
          {isAdmin && uniqueCinemas.length > 1 && (
            <select
              value={filterCinema}
              onChange={(e) => setFilterCinema(e.target.value)}
              className="rounded-xl border border-zinc-300 px-3 py-2 text-xs bg-white font-semibold"
            >
              <option value="ALL">Semua Cabang</option>
              {uniqueCinemas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleStudios.map((st) => {
            const weekdayExtra = Number(st.weekday_surcharge || 0);
            const weekendTotal = weekdayExtra + Number(st.weekend_surcharge || 0);
            const holidayTotal = weekdayExtra + Number(st.holiday_surcharge || 0);
            return (
              <div
                key={st.id}
                className="rounded-2xl border border-zinc-200 p-4 space-y-3 bg-zinc-50/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[var(--brand-primary-dark)]">
                      {st.cinema_name || "Cabang"} • {st.studio_type || "2D"}
                    </span>
                    <h4 className="text-sm font-extrabold text-zinc-900">{st.name}</h4>
                  </div>
                  <button
                    type="button"
                    disabled={savingStudioId === st.id}
                    onClick={() => saveStudioPricing(st)}
                    className="rounded-xl bg-[var(--brand-primary-dark)] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[var(--brand-primary-darker)] disabled:opacity-50"
                  >
                    {savingStudioId === st.id ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-600 mb-1">
                      + Weekday (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={st.weekday_surcharge ?? 0}
                      onChange={(e) => updateStudioField(st.id, "weekday_surcharge", e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-600 mb-1">
                      + Weekend (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={st.weekend_surcharge}
                      onChange={(e) => updateStudioField(st.id, "weekend_surcharge", e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-600 mb-1">
                      + Libur Nas. (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={st.holiday_surcharge}
                      onChange={(e) => updateStudioField(st.id, "holiday_surcharge", e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-amber-700 mb-1">
                      + Kursi VIP /kursi (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={st.vip_surcharge ?? 15000}
                      onChange={(e) => updateStudioField(st.id, "vip_surcharge", e.target.value)}
                      className="w-full rounded-lg border border-amber-200 bg-amber-50/40 px-2.5 py-1.5 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-purple-700 mb-1">
                      + Sweetbox /sofa 2 kursi (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={st.sweetbox_surcharge ?? 20000}
                      onChange={(e) => updateStudioField(st.id, "sweetbox_surcharge", e.target.value)}
                      className="w-full rounded-lg border border-purple-200 bg-purple-50/40 px-2.5 py-1.5 text-xs font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-600 pt-1">
                  <span>
                    Weekday: <strong className="text-zinc-900">Base + {formatRp(weekdayExtra)}</strong>
                  </span>
                  <span>
                    Weekend: <strong className="text-amber-700">Base + {formatRp(weekendTotal)}</strong>
                  </span>
                  <span>
                    Libur: <strong className="text-rose-700">Base + {formatRp(holidayTotal)}</strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
