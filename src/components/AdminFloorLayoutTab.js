"use client";

import { useEffect, useMemo, useState } from "react";
import { DeskChairVisual, isFacilityCategory } from "@/components/DeskChairVisual";

const CATEGORY_META = {
  INDIVIDUAL_DESK: {
    label: "Individual Desk",
    short: "IND",
    defaultPrice: 25000,
    bg: "bg-sky-50 border-sky-400 text-sky-950",
    dot: "bg-sky-500",
    prefix: "A",
  },
  GROUP_DESK: {
    label: "Group Desk",
    short: "GRP",
    defaultPrice: 45000,
    bg: "bg-amber-50 border-amber-400 text-amber-950",
    dot: "bg-amber-500",
    prefix: "G",
  },
  STUDY_ROOM: {
    label: "Study Room",
    short: "STD",
    defaultPrice: 85000,
    bg: "bg-emerald-50 border-emerald-400 text-emerald-950",
    dot: "bg-emerald-500",
    prefix: "SR",
  },
  COLLABORATE_ROOM: {
    label: "Collaborate Room",
    short: "COL",
    defaultPrice: 150000,
    bg: "bg-rose-50 border-rose-400 text-rose-950",
    dot: "bg-rose-500",
    prefix: "CR",
  },
  TOILET: {
    label: "Kamar Mandi / WC",
    short: "WC",
    defaultPrice: 0,
    isFacility: true,
    bg: "bg-slate-100 border-slate-400 border-dashed text-slate-800",
    dot: "bg-slate-500",
    prefix: "WC",
  },
  STAIRS: {
    label: "Tangga",
    short: "TANGGA",
    defaultPrice: 0,
    isFacility: true,
    bg: "bg-slate-100 border-slate-400 border-dashed text-slate-800",
    dot: "bg-slate-500",
    prefix: "TANGGA",
  },
  ELEVATOR: {
    label: "Lift",
    short: "LIFT",
    defaultPrice: 0,
    isFacility: true,
    bg: "bg-slate-100 border-slate-400 border-dashed text-slate-800",
    dot: "bg-slate-500",
    prefix: "LIFT",
  },
  ENTRANCE: {
    label: "Pintu Masuk",
    short: "MASUK",
    defaultPrice: 0,
    isFacility: true,
    bg: "bg-stone-100 border-stone-400 border-dashed text-stone-800",
    dot: "bg-stone-600",
    prefix: "MASUK",
  },
  PANTRY: {
    label: "Pantry / Kopi",
    short: "PANTRY",
    defaultPrice: 0,
    isFacility: true,
    bg: "bg-amber-50/70 border-amber-400 border-dashed text-amber-900",
    dot: "bg-amber-600",
    prefix: "PANTRY",
  },
  MUSHOLLA: {
    label: "Musholla",
    short: "MUSHOLLA",
    defaultPrice: 0,
    isFacility: true,
    bg: "bg-emerald-50/70 border-emerald-400 border-dashed text-emerald-900",
    dot: "bg-emerald-600",
    prefix: "MUSHOLLA",
  },
  PRINTER: {
    label: "Area Print",
    short: "PRINT",
    defaultPrice: 0,
    isFacility: true,
    bg: "bg-slate-100 border-slate-400 border-dashed text-slate-800",
    dot: "bg-slate-500",
    prefix: "PRINT",
  },
};

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

export default function AdminFloorLayoutTab() {
  const [floors, setFloors] = useState([]);
  const [selectedFloorId, setSelectedFloorId] = useState(null);
  const [desks, setDesks] = useState([]);
  const [gridCols, setGridCols] = useState(10);
  const [gridRows, setGridRows] = useState(8);
  const [categoryPrices, setCategoryPrices] = useState({
    INDIVIDUAL_DESK: 25000,
    GROUP_DESK: 45000,
    STUDY_ROOM: 85000,
    COLLABORATE_ROOM: 150000,
  });
  const [activeTool, setActiveTool] = useState("INDIVIDUAL_DESK"); // category or "GROUP_CLUSTER_4" or "ERASER" or "ROTATE" or "SELECT"
  const [defaultRotation, setDefaultRotation] = useState(0);
  const [selectedDeskKey, setSelectedDeskKey] = useState(null);

  const [newFloorName, setNewFloorName] = useState("");
  const [newFloorNumber, setNewFloorNumber] = useState(2);
  const [editFloorName, setEditFloorName] = useState("");
  const [showEditFloor, setShowEditFloor] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ type: "", text: "" });

  const loadFloors = async (keepFloorId = null) => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/floors", { cache: "no-store" }).then((r) => r.json());
      if (res.success) {
        const list = res.floors || [];
        setFloors(list);
        if (res.categoryPrices) {
          setCategoryPrices((prev) => ({ ...prev, ...res.categoryPrices }));
        }
        const target =
          list.find((f) => Number(f.id) === Number(keepFloorId || selectedFloorId)) || list[0] || null;
        if (target) {
          setSelectedFloorId(target.id);
          setEditFloorName(target.name || "");
          setGridCols(Number(target.grid_cols) || 10);
          setGridRows(Number(target.grid_rows) || 8);
          setDesks(
            (target.desks || []).map((d) => ({
              ...d,
              _key: `d-${d.id}`,
            }))
          );
        }
      }
    } catch {
      setToast({ type: "error", text: "Gagal memuat data lantai." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFloors();
  }, []);

  const currentFloor = useMemo(
    () => floors.find((f) => Number(f.id) === Number(selectedFloorId)) || null,
    [floors, selectedFloorId]
  );

  const handleSelectFloor = (floor) => {
    setSelectedFloorId(floor.id);
    setEditFloorName(floor.name || "");
    setGridCols(Number(floor.grid_cols) || 10);
    setGridRows(Number(floor.grid_rows) || 8);
    setDesks((floor.desks || []).map((d) => ({ ...d, _key: `d-${d.id}` })));
    setSelectedDeskKey(null);
  };

  const handleRenameFloor = async (e) => {
    e.preventDefault();
    if (!selectedFloorId || !editFloorName.trim()) return;
    setSaving(true);
    setToast({ type: "", text: "" });
    try {
      const res = await fetch("/api/admin/floors", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          floorId: selectedFloorId,
          name: editFloorName.trim(),
          gridCols,
          gridRows,
        }),
      }).then((r) => r.json());
      if (!res.success) throw new Error(res.error || "Gagal mengubah nama lantai.");
      setToast({ type: "ok", text: `Nama lantai diubah menjadi "${editFloorName.trim()}".` });
      await loadFloors(selectedFloorId);
    } catch (err) {
      setToast({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFloor = async () => {
    if (!selectedFloorId || floors.length <= 1) return;
    setSaving(true);
    setToast({ type: "", text: "" });
    try {
      const res = await fetch(`/api/admin/floors?floorId=${selectedFloorId}`, {
        method: "DELETE",
      }).then((r) => r.json());
      if (!res.success) throw new Error(res.error || "Gagal menghapus lantai.");
      setToast({ type: "ok", text: "Lantai berhasil dihapus." });
      await loadFloors();
    } catch (err) {
      setToast({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleAddFloor = async (e) => {
    e.preventDefault();
    const floorTitle = newFloorName.trim() || `Lantai ${floors.length + 1}`;
    setSaving(true);
    setToast({ type: "", text: "" });
    try {
      const res = await fetch("/api/admin/floors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: floorTitle,
          floorNumber: Number(newFloorNumber) || floors.length + 1,
          gridCols: 10,
          gridRows: 8,
        }),
      }).then((r) => r.json());
      if (!res.success) throw new Error(res.error || "Gagal menambah lantai");
      setNewFloorName("");
      setNewFloorNumber(floors.length + 2);
      setToast({ type: "ok", text: `Lantai "${res.floor.name}" berhasil ditambahkan.` });
      await loadFloors(res.floor.id);
    } catch (err) {
      setToast({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const occupiedMap = useMemo(() => {
    const map = new Map();
    for (const d of desks) {
      const w = Number(d.width_cells) || 1;
      const h = Number(d.height_cells) || 1;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          map.set(`${Number(d.pos_x) + dx},${Number(d.pos_y) + dy}`, d);
        }
      }
    }
    return map;
  }, [desks]);

  const nextDeskCode = (category) => {
    const prefix = CATEGORY_META[category]?.prefix || "M";
    const used = new Set(desks.map((d) => String(d.desk_number).toUpperCase()));
    let n = 1;
    while (used.has(`${prefix}${n}`)) n++;
    return `${prefix}${n}`;
  };

  const handleCellClick = (x, y) => {
    const existing = occupiedMap.get(`${x},${y}`);
    if (existing) {
      if (activeTool === "ERASER") {
        setDesks((prev) =>
          prev.filter((d) => {
            const dx = Number(d.pos_x) || 0;
            const dy = Number(d.pos_y) || 0;
            const dw = Number(d.width_cells) || 1;
            const dh = Number(d.height_cells) || 1;
            const coversCell = x >= dx && x < dx + dw && y >= dy && y < dy + dh;
            return !coversCell;
          })
        );
        if (selectedDeskKey === existing._key) setSelectedDeskKey(null);
      } else if (activeTool === "ROTATE") {
        const nextRot = ((Number(existing.rotation) || 0) + 90) % 360;
        setDesks((prev) =>
          prev.map((d) => (d._key === existing._key ? { ...d, rotation: nextRot } : d))
        );
        setSelectedDeskKey(existing._key);
      } else {
        setSelectedDeskKey(existing._key);
      }
      return;
    }

    if (activeTool === "ERASER" || activeTool === "ROTATE" || activeTool === "SELECT") return;

    // 1-click 4-seat Group Desk cluster (2x2 per-seat shared table)
    if (activeTool === "GROUP_CLUSTER_4") {
      if (gridCols < 2 || gridRows < 2) {
        setToast({ type: "error", text: "Ukuran grid minimal 2×2 untuk Blok Group." });
        return;
      }
      const startX = Math.min(x, gridCols - 2);
      const startY = Math.min(y, gridRows - 2);
      const cells = [
        { cx: startX, cy: startY, rot: 180 },
        { cx: startX + 1, cy: startY, rot: 180 },
        { cx: startX, cy: startY + 1, rot: 0 },
        { cx: startX + 1, cy: startY + 1, rot: 0 },
      ];
      if (cells.some((c) => occupiedMap.has(`${c.cx},${c.cy}`))) {
        setToast({
          type: "error",
          text: "Area 2×2 di posisi ini sudah terisi sebagian. Pilih area dengan 4 kotak kosong berdekatan.",
        });
        return;
      }
      setToast({ type: "", text: "" });
      const used = new Set(desks.map((d) => String(d.desk_number).toUpperCase()));
      let n = 1;
      const newCluster = cells.map((c, idx) => {
        while (used.has(`G${n}`)) n++;
        const code = `G${n}`;
        used.add(code);
        return {
          _key: `new-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
          desk_number: code,
          pos_x: c.cx,
          pos_y: c.cy,
          width_cells: 1,
          height_cells: 1,
          space_category: "GROUP_DESK",
          hourly_price: Number(categoryPrices.GROUP_DESK ?? 45000),
          rotation: c.rot,
        };
      });
      setDesks((prev) => [...prev, ...newCluster]);
      setSelectedDeskKey(newCluster[0]._key);
      return;
    }

    const meta = CATEGORY_META[activeTool] || CATEGORY_META.INDIVIDUAL_DESK;
    const desiredW = activeTool === "COLLABORATE_ROOM" ? 3 : activeTool === "STUDY_ROOM" ? 2 : 1;
    const desiredH = activeTool === "COLLABORATE_ROOM" || activeTool === "STUDY_ROOM" ? 2 : 1;
    let fitW = desiredW;
    let fitH = desiredH;
    const canFit = (w, h) => {
      if (x + w > gridCols || y + h > gridRows) return false;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          if (occupiedMap.has(`${x + dx},${y + dy}`)) return false;
        }
      }
      return true;
    };
    if (!canFit(fitW, fitH)) {
      fitW = 1;
      fitH = 1;
    }

    const newKey = `new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newDesk = {
      _key: newKey,
      desk_number: nextDeskCode(activeTool),
      pos_x: x,
      pos_y: y,
      width_cells: fitW,
      height_cells: fitH,
      space_category: activeTool,
      hourly_price: meta.isFacility ? 0 : Number(categoryPrices[activeTool] ?? meta.defaultPrice),
      rotation: defaultRotation,
    };
    setDesks((prev) => [...prev, newDesk]);
    setSelectedDeskKey(newKey);
  };

  const selectedDesk = useMemo(
    () => desks.find((d) => d._key === selectedDeskKey) || null,
    [desks, selectedDeskKey]
  );

  const updateSelectedDesk = (patch) => {
    if (!selectedDeskKey) return;
    setDesks((prev) =>
      prev.map((d) => (d._key === selectedDeskKey ? { ...d, ...patch } : d))
    );
  };

  const handleSaveLayout = async () => {
    setSaving(true);
    setToast({ type: "", text: "" });
    try {
      let targetFloorId = selectedFloorId;
      if (!targetFloorId) {
        const createRes = await fetch("/api/admin/floors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "Lantai 1",
            floorNumber: 1,
            gridCols,
            gridRows,
          }),
        }).then((r) => r.json());
        if (!createRes.success || !createRes.floor?.id) {
          throw new Error(createRes.error || "Gagal membuat Lantai 1.");
        }
        targetFloorId = createRes.floor.id;
        setSelectedFloorId(targetFloorId);
      }

      const res = await fetch("/api/admin/floors", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          floorId: targetFloorId,
          gridCols,
          gridRows,
          categoryPrices,
          desks: desks.map((d) => ({
            id: d.id || undefined,
            desk_number: d.desk_number,
            pos_x: Number(d.pos_x),
            pos_y: Number(d.pos_y),
            width_cells: Number(d.width_cells) || 1,
            height_cells: Number(d.height_cells) || 1,
            space_category: d.space_category,
            hourly_price: isFacilityCategory(d.space_category)
              ? 0
              : Number(categoryPrices[d.space_category] ?? d.hourly_price ?? 25000),
            rotation: Number(d.rotation) || 0,
          })),
        }),
      }).then((r) => r.json());
      if (!res.success) throw new Error(res.error || "Gagal menyimpan denah lantai.");
      setToast({ type: "ok", text: "Denah lantai berhasil disimpan ke database!" });
      await loadFloors(targetFloorId);
    } catch (err) {
      setToast({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">Memuat builder denah lantai...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Builder Denah Lantai & Posisi Meja</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Gambar posisi meja/ruangan per lantai secara manual, tentukan nomor kursi, kategori, dan harga per jam.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSaveLayout}
          disabled={saving}
          className="rounded-xl bg-[#D94E32] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#c44228] disabled:opacity-50 transition cursor-pointer"
        >
          {saving ? "Menyimpan..." : "Simpan Denah Lantai"}
        </button>
      </div>

      {toast.text && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold ${
            toast.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-700"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Floor Selector + Rename/Delete + Add Floor */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {floors.map((fl) => (
              <button
                key={fl.id}
                type="button"
                onClick={() => handleSelectFloor(fl)}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                  Number(fl.id) === Number(selectedFloorId)
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {fl.name} ({fl.desks?.length || 0} unit)
              </button>
            ))}
            {currentFloor && (
              <button
                type="button"
                onClick={() => {
                  setEditFloorName(currentFloor.name || "");
                  setShowEditFloor((v) => !v);
                }}
                className={`rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                  showEditFloor
                    ? "border-[#D94E32] bg-[#D94E32]/10 text-[#D94E32]"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {showEditFloor ? "Tutup Ubah" : "Ubah Lantai"}
              </button>
            )}
          </div>

          <form onSubmit={handleAddFloor} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newFloorName}
              onChange={(e) => setNewFloorName(e.target.value)}
              placeholder={`Nama lantai baru (mis: Lantai ${floors.length + 1})`}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 w-52"
            />
            <input
              type="number"
              min={1}
              max={20}
              value={newFloorNumber}
              onChange={(e) => setNewFloorNumber(e.target.value)}
              className="rounded-xl border border-slate-200 px-2.5 py-2 text-xs text-slate-800 w-16"
              title="Nomor Lantai"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              + Tambah Lantai
            </button>
          </form>
        </div>

        {currentFloor && showEditFloor && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <form
              onSubmit={async (e) => {
                await handleRenameFloor(e);
                setShowEditFloor(false);
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <span className="text-[11px] font-bold text-slate-500">Ubah Nama Lantai Aktif:</span>
              <input
                type="text"
                value={editFloorName}
                onChange={(e) => setEditFloorName(e.target.value)}
                placeholder="Nama lantai (mis: Lantai 1)"
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-900 w-52"
              />
              <button
                type="submit"
                disabled={saving || !editFloorName.trim()}
                className="rounded-xl bg-slate-100 border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-200 disabled:opacity-50 cursor-pointer"
              >
                Simpan Nama
              </button>
            </form>

            {floors.length > 1 && (
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  await handleDeleteFloor();
                  setShowEditFloor(false);
                }}
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
              >
                Hapus Lantai "{currentFloor.name}"
              </button>
            )}
          </div>
        )}
      </div>

      {/* Universal Pricing per Category */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
            Tarif Universal per Kategori (/Jam)
          </h3>
          <span className="text-[11px] text-slate-500">Berlaku seragam di seluruh lantai</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {["INDIVIDUAL_DESK", "GROUP_DESK", "STUDY_ROOM", "COLLABORATE_ROOM"].map((catKey) => {
            const meta = CATEGORY_META[catKey];
            return (
              <div key={catKey} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${meta.dot}`} />
                  <span className="text-xs font-bold text-slate-800 truncate">{meta.label}</span>
                </div>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={categoryPrices[catKey] ?? meta.defaultPrice}
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value) || 0);
                    setCategoryPrices((prev) => ({ ...prev, [catKey]: val }));
                    setDesks((prev) =>
                      prev.map((d) => (d.space_category === catKey ? { ...d, hourly_price: val } : d))
                    );
                  }}
                  className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1 text-right text-xs font-bold text-slate-900"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Tools Palette */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-5 items-start">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="space-y-3 pb-3 border-b border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">Meja &amp; Ruang:</span>
                {Object.entries(CATEGORY_META)
                  .filter(([, meta]) => !meta.isFacility)
                  .map(([key, meta]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveTool(key)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                        activeTool === key
                          ? `${meta.bg} ring-2 ring-slate-900/20`
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                      {meta.label}
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => setActiveTool("GROUP_CLUSTER_4")}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                    activeTool === "GROUP_CLUSTER_4"
                      ? "bg-amber-50 border-amber-500 text-amber-950 ring-2 ring-amber-400/30"
                      : "border-amber-200 bg-amber-50/40 text-amber-900 hover:bg-amber-50"
                  }`}
                  title="Tempatkan 1 meja grup berisi 4 kursi (2×2) sekaligus"
                >
                  + Blok Group (4 Kursi)
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span>Grid:</span>
                <input
                  type="number"
                  min={4}
                  max={18}
                  value={gridCols}
                  onChange={(e) => setGridCols(Math.max(4, Math.min(18, Number(e.target.value) || 10)))}
                  className="w-14 rounded-lg border border-slate-200 px-2 py-1 text-center font-semibold"
                />
                <span>×</span>
                <input
                  type="number"
                  min={4}
                  max={14}
                  value={gridRows}
                  onChange={(e) => setGridRows(Math.max(4, Math.min(14, Number(e.target.value) || 8)))}
                  className="w-14 rounded-lg border border-slate-200 px-2 py-1 text-center font-semibold"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">Fasilitas:</span>
              {Object.entries(CATEGORY_META)
                .filter(([, meta]) => meta.isFacility)
                .map(([key, meta]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTool(key)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      activeTool === key
                        ? `${meta.bg} ring-2 ring-slate-900/20`
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${meta.dot}`} />
                    {meta.label}
                  </button>
                ))}
              <button
                type="button"
                onClick={() => setActiveTool("ROTATE")}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                  activeTool === "ROTATE"
                    ? "border-amber-500 bg-amber-50 text-amber-800 ring-2 ring-amber-400/30"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                ↻ Putar (Klik Meja)
              </button>
              <button
                type="button"
                onClick={() => setActiveTool("ERASER")}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                  activeTool === "ERASER"
                    ? "border-rose-500 bg-rose-50 text-rose-700"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                Hapus Unit
              </button>
              <button
                type="button"
                onClick={() => {
                  setDesks([]);
                  setSelectedDeskKey(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              >
                Kosongkan Lantai
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">Arah Awal:</span>
              {[
                { deg: 0, label: "↑ 0°" },
                { deg: 90, label: "→ 90°" },
                { deg: 180, label: "↓ 180°" },
                { deg: 270, label: "← 270°" },
              ].map((opt) => (
                <button
                  key={opt.deg}
                  type="button"
                  onClick={() => setDefaultRotation(opt.deg)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    defaultRotation === opt.deg
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            {activeTool === "GROUP_CLUSTER_4"
              ? "Mode Blok Group (4 Kursi) aktif: klik kotak kosong di grid yang memiliki ruang 2×2 untuk langsung menaruh 4 kursi saling berhadapan."
              : activeTool === "ROTATE"
                ? "Mode Putar aktif: klik meja mana saja di grid untuk memutar arahnya +90°."
                : activeTool === "ERASER"
                  ? "Mode Hapus aktif: klik meja/ruang di grid untuk menghapusnya."
                  : "Klik kotak kosong untuk menempatkan meja/ruang sesuai kategori aktif. Klik meja yang sudah ada untuk mengedit kode kursi, arah hadap, atau ukuran."}
          </p>

          {/* 2D Grid Canvas */}
          <div className="overflow-x-auto pb-2">
            <div
              className="grid gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 min-w-[640px]"
                style={{
                gridTemplateColumns: `repeat(${gridCols}, minmax(60px, 1fr))`,
                gridTemplateRows: `repeat(${gridRows}, 72px)`,
              }}
            >
              {Array.from({ length: gridRows }).map((_, y) =>
                Array.from({ length: gridCols }).map((__, x) => {
                  const occ = occupiedMap.get(`${x},${y}`);
                  if (occ && (Number(occ.pos_x) !== x || Number(occ.pos_y) !== y)) {
                    return null;
                  }
                  if (occ) {
                    const meta = CATEGORY_META[occ.space_category] || CATEGORY_META.INDIVIDUAL_DESK;
                    const isSelected = occ._key === selectedDeskKey;
                    return (
                      <button
                        key={`${x}-${y}`}
                        type="button"
                        onClick={() => handleCellClick(x, y)}
                        style={{
                          gridColumn: `${x + 1} / span ${Number(occ.width_cells) || 1}`,
                          gridRow: `${y + 1} / span ${Number(occ.height_cells) || 1}`,
                        }}
                        className={`p-1 flex flex-col items-center justify-center text-center transition cursor-pointer rounded-xl ${
                          isSelected
                            ? "ring-2 ring-[#D94E32] bg-[#D94E32]/5"
                            : "hover:scale-105"
                        }`}
                      >
                        <DeskChairVisual
                          category={occ.space_category}
                          label={occ.desk_number}
                          selected={isSelected}
                          rotation={occ.rotation || 0}
                        />
                        {!isFacilityCategory(occ.space_category) ? (
                          <span className="text-[9px] font-semibold text-slate-600 mt-0.5">
                            {formatRupiah(occ.hourly_price)}/j
                          </span>
                        ) : (
                          <span className="text-[9px] font-bold text-slate-600 mt-0.5">
                            {occ.desk_number}
                          </span>
                        )}
                      </button>
                    );
                  }

                  return (
                    <button
                      key={`${x}-${y}`}
                      type="button"
                      onClick={() => handleCellClick(x, y)}
                      style={{
                        gridColumn: `${x + 1} / span 1`,
                        gridRow: `${y + 1} / span 1`,
                      }}
                      className="rounded-xl border border-dashed border-slate-200 bg-white/70 hover:bg-white hover:border-slate-400 transition text-[10px] text-slate-300 hover:text-slate-500 cursor-pointer"
                      title={`Baris ${y + 1}, Kolom ${x + 1}`}
                    >
                      +
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Selected Desk Inspector */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900">
            {currentFloor ? `Properti Unit (${currentFloor.name})` : "Properti Unit"}
          </h3>

          {!selectedDesk ? (
            <p className="text-xs text-slate-500 leading-relaxed">
              Pilih salah satu meja/ruang di denah untuk mengubah kode kursi, kategori, ukuran cell, atau harga per jam.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-700">Nomor / Kode Kursi</label>
                <input
                  type="text"
                  value={selectedDesk.desk_number}
                  onChange={(e) => updateSelectedDesk({ desk_number: e.target.value.toUpperCase() })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-700">Kategori Ruang</label>
                <select
                  value={selectedDesk.space_category}
                  onChange={(e) => {
                    const cat = e.target.value;
                    updateSelectedDesk({
                      space_category: cat,
                      hourly_price: CATEGORY_META[cat]?.defaultPrice || selectedDesk.hourly_price,
                    });
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800"
                >
                  {Object.entries(CATEGORY_META).map(([k, m]) => (
                    <option key={k} value={k}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              {!isFacilityCategory(selectedDesk.space_category) && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-semibold">Tarif Universal</span>
                  <strong className="text-slate-900">
                    {formatRupiah(categoryPrices[selectedDesk.space_category] ?? selectedDesk.hourly_price)}/jam
                  </strong>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold text-slate-700">Arah Hadap / Rotasi</label>
                  <button
                    type="button"
                    onClick={() => updateSelectedDesk({ rotation: ((Number(selectedDesk.rotation) || 0) + 90) % 360 })}
                    className="text-[11px] font-bold text-[#D94E32] hover:underline cursor-pointer"
                  >
                    ↻ Putar 90°
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { deg: 0, label: "↑ 0°" },
                    { deg: 90, label: "→ 90°" },
                    { deg: 180, label: "↓ 180°" },
                    { deg: 270, label: "← 270°" },
                  ].map((opt) => (
                    <button
                      key={opt.deg}
                      type="button"
                      onClick={() => updateSelectedDesk({ rotation: opt.deg })}
                      className={`rounded-lg border py-1.5 text-[11px] font-bold transition cursor-pointer ${
                        (Number(selectedDesk.rotation) || 0) === opt.deg
                          ? "border-[#D94E32] bg-[#D94E32] text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const rot = Number(selectedDesk.rotation) || 0;
                    const cat = selectedDesk.space_category;
                    setDesks((prev) =>
                      prev.map((d) => (d.space_category === cat ? { ...d, rotation: rot } : d))
                    );
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                >
                  Terapkan Arah Ini ke Semua {CATEGORY_META[selectedDesk.space_category]?.label || "Kategori Ini"}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">Lebar (Cell)</label>
                  <select
                    value={selectedDesk.width_cells || 1}
                    onChange={(e) => updateSelectedDesk({ width_cells: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>{n} Cell</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-700">Panjang (Cell)</label>
                  <select
                    value={selectedDesk.height_cells || 1}
                    onChange={(e) => updateSelectedDesk({ height_cells: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs font-semibold"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>{n} Cell</option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDesks((prev) => prev.filter((d) => d._key !== selectedDesk._key));
                  setSelectedDeskKey(null);
                }}
                className="w-full rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
              >
                Hapus Meja Ini
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
