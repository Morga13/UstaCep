import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Package, Plus, Trash2, Wrench } from "lucide-react";
import { db } from "../db/db";
import { savePayment, saveService } from "../db/repo";
import type { ServiceRecord } from "../types";
import { round2 } from "../utils/format";
import { formatTRY, todayISO, uid } from "../utils/format";
import {
  Button,
  Field,
  Input,
  Modal,
  Select,
  Textarea,
  useToast,
} from "./ui";

interface PartRow {
  key: string;
  partId: string; // "" = serbest kalem
  name: string;
  qty: string;
  unitPrice: string;
}

function num(v: string): number {
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export function ServiceFormModal({
  open,
  onClose,
  service,
  prefillCustomerId,
}: {
  open: boolean;
  onClose: () => void;
  service?: ServiceRecord | null;
  prefillCustomerId?: string;
}) {
  const { toast } = useToast();
  const customers = useLiveQuery(() => db.customers.toArray(), []) ?? [];
  const parts = useLiveQuery(() => db.parts.toArray(), []) ?? [];

  const [customerId, setCustomerId] = useState("");
  const [title, setTitle] = useState("");
  const [device, setDevice] = useState("");
  const [date, setDate] = useState(todayISO());
  const [laborCost, setLaborCost] = useState("");
  const [discount, setDiscount] = useState("");
  const [note, setNote] = useState("");
  const [rows, setRows] = useState<PartRow[]>([]);
  const [payNow, setPayNow] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const sortedCustomers = useMemo(
    () => customers.slice().sort((a, b) => a.name.localeCompare(b.name, "tr")),
    [customers],
  );
  const sortedParts = useMemo(
    () => parts.slice().sort((a, b) => a.name.localeCompare(b.name, "tr")),
    [parts],
  );
  const partMap = useMemo(() => new Map(parts.map((p) => [p.id, p])), [parts]);

  useEffect(() => {
    if (!open) return;
    setError("");
    setSaving(false);
    if (service) {
      setCustomerId(service.customerId);
      setTitle(service.title);
      setDevice(service.device ?? "");
      setDate(service.date);
      setLaborCost(String(service.laborCost));
      setDiscount(service.discount ? String(service.discount) : "");
      setNote(service.note ?? "");
      setRows(
        service.parts.map((p) => ({
          key: uid(),
          partId: p.partId && partMap.has(p.partId) ? p.partId : "",
          name: p.name,
          qty: String(p.qty),
          unitPrice: String(p.unitPrice),
        })),
      );
      setPayNow(false);
    } else {
      setCustomerId(prefillCustomerId ?? "");
      setTitle("");
      setDevice("");
      setDate(todayISO());
      setLaborCost("");
      setDiscount("");
      setNote("");
      setRows([]);
      setPayNow(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, service, prefillCustomerId]);

  const partsSum = round2(
    rows.reduce((sum, r) => sum + num(r.qty) * num(r.unitPrice), 0),
  );
  const total = Math.max(0, round2(num(laborCost) + partsSum - num(discount)));

  function addCatalogRow() {
    if (sortedParts.length === 0) {
      addManualRow();
      return;
    }
    const first = sortedParts[0];
    addRow({
      key: uid(),
      partId: first.id,
      name: first.name,
      qty: "1",
      unitPrice: String(first.price),
    });
  }

  function addManualRow() {
    addRow({ key: uid(), partId: "", name: "", qty: "1", unitPrice: "" });
  }

  function addRow(row: PartRow) {
    setRows((prev) => [...prev, row]);
  }

  function updateRow(key: string, patch: Partial<PartRow>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function removeRow(key: string) {
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  function handlePartSelect(key: string, partId: string) {
    if (!partId) {
      updateRow(key, { partId: "", name: "", unitPrice: "" });
      return;
    }
    const part = partMap.get(partId);
    if (!part) {
      updateRow(key, { partId: "" });
      return;
    }
    updateRow(key, {
      partId,
      name: part.name,
      unitPrice: String(part.price),
    });
  }

  async function submit() {
    if (saving) return;
    setError("");
    if (!customerId) {
      setError("Lütfen müşteri seçin.");
      return;
    }
    if (!title.trim()) {
      setError("Bakım başlığı zorunlu.");
      return;
    }
    if (!date) {
      setError("Tarih seçin.");
      return;
    }
    const cleanRows = rows.filter((r) => r.partId || r.name.trim());
    for (const r of cleanRows) {
      if (!r.name.trim()) {
        setError("Parça adı boş olamaz.");
        return;
      }
      if (num(r.qty) <= 0) {
        setError(`"${r.name}" için miktar 0'dan büyük olmalı.`);
        return;
      }
      if (num(r.unitPrice) < 0) {
        setError(`"${r.name}" için birim fiyat geçersiz.`);
        return;
      }
    }
    if (!service && payNow && total <= 0) {
      setError("Peşin tahsilat için toplam tutar 0'dan büyük olmalı.");
      return;
    }

    setSaving(true);
    try {
      const saved = await saveService({
        id: service?.id,
        customerId,
        title: title.trim(),
        device: device.trim() || undefined,
        date,
        laborCost: num(laborCost),
        discount: num(discount),
        note: note.trim() || undefined,
        parts: cleanRows.map((r) => ({
          partId: r.partId || undefined,
          name: r.name.trim(),
          qty: num(r.qty),
          unitPrice: num(r.unitPrice),
        })),
      });
      if (!service && payNow && total > 0) {
        await savePayment({
          customerId,
          serviceId: saved.id,
          amount: total,
          date,
          method: "nakit",
          note: "Peşin tahsilat",
        });
      }
      toast(
        service
          ? "Bakım kaydı güncellendi."
          : payNow
            ? "Bakım kaydı eklendi ve tahsil edildi."
            : "Bakım kaydı eklendi.",
      );
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kayıt başarısız.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={service ? "Bakımı Düzenle" : "Yeni Bakım Kaydı"}
      description={
        service
          ? "Kaydı güncelleyin; stok farkı otomatik düzeltilir."
          : "Yapılan işlemi, kullanılan parçaları ve ücreti girin."
      }
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Vazgeç
          </Button>
          <Button onClick={submit} disabled={saving}>
            <Wrench size={16} /> {service ? "Güncelle" : "Kaydet"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Müşteri">
            <Select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              aria-label="Müşteri"
            >
              <option value="">Müşteri seçin…</option>
              {sortedCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tarih">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Bakım Başlığı">
            <Input
              placeholder="Örn. Kombi arıza tespiti ve bakımı"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus={!service}
            />
          </Field>
          <Field label="Cihaz / Model (opsiyonel)">
            <Input
              placeholder="Örn. Vaillant ecoTEC"
              value={device}
              onChange={(e) => setDevice(e.target.value)}
            />
          </Field>
        </div>

        {/* Parts */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="label !mb-0">Kullanılan Parçalar</span>
            <div className="flex gap-1.5">
              <Button size="sm" variant="soft" onClick={addCatalogRow}>
                <Package size={14} /> Katalogdan Ekle
              </Button>
              <Button size="sm" variant="outline" onClick={addManualRow}>
                <Plus size={14} /> Serbest Kalem
              </Button>
            </div>
          </div>

          {rows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-3.5 py-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Parça kullanılmadıysa boş bırakın. Katalogdan eklenen parçalar kayıt
              anında stoktan düşülür.
            </p>
          ) : (
            <div className="space-y-2">
              {rows.map((r) => {
                const part = r.partId ? partMap.get(r.partId) : undefined;
                const qty = num(r.qty);
                const insufficient = part ? qty > part.stock : false;
                return (
                  <div
                    key={r.key}
                    className="rounded-2xl border border-slate-200 bg-slate-50/60 p-2.5 dark:border-slate-700 dark:bg-slate-800/40"
                  >
                    <div className="flex flex-wrap items-start gap-2">
                      <div className="min-w-[130px] flex-1 space-y-1.5">
                        <Select
                          value={r.partId}
                          onChange={(e) => handlePartSelect(r.key, e.target.value)}
                          className="!py-2 text-xs"
                          aria-label="Parça seçimi"
                        >
                          <option value="">Serbest kalem</option>
                          {sortedParts.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} (Stok: {p.stock} {p.unit})
                            </option>
                          ))}
                        </Select>
                        {!r.partId && (
                          <Input
                            value={r.name}
                            onChange={(e) => updateRow(r.key, { name: e.target.value })}
                            placeholder="Parça / hizmet adı"
                            className="!py-2 text-xs"
                          />
                        )}
                        {insufficient && (
                          <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                            Stok yetersiz: mevcut {part?.stock} {part?.unit}. Stok 0'a düşecek.
                          </p>
                        )}
                      </div>
                      <div className="flex items-end gap-2">
                        <div className="w-[72px]">
                          <label className="mb-1 block text-[10px] font-semibold text-slate-500 uppercase">
                            Miktar
                          </label>
                          <Input
                            type="number"
                            min="0"
                            step="1"
                            inputMode="decimal"
                            value={r.qty}
                            onChange={(e) => updateRow(r.key, { qty: e.target.value })}
                            className="!py-2 text-center text-xs"
                            aria-label="Miktar"
                          />
                        </div>
                        <div className="w-[104px]">
                          <label className="mb-1 block text-[10px] font-semibold text-slate-500 uppercase">
                            Birim Fiyat
                          </label>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            value={r.unitPrice}
                            onChange={(e) =>
                              updateRow(r.key, { unitPrice: e.target.value })
                            }
                            className="!py-2 text-right text-xs"
                            aria-label="Birim fiyat"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => removeRow(r.key)}
                          className="mb-0.5 rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                          aria-label="Parçayı kaldır"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="İşçilik Ücreti (₺)">
            <Input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="0,00"
              value={laborCost}
              onChange={(e) => setLaborCost(e.target.value)}
            />
          </Field>
          <Field label="İndirim (₺)">
            <Input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="0,00"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
            />
          </Field>
        </div>

        <Field label="Not (opsiyonel)">
          <Textarea
            rows={2}
            placeholder="Yapılan işlem, kullanılan malzeme, müşteriye not…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>

        {/* Totals */}
        <div className="rounded-2xl bg-slate-900 px-4 py-3.5 text-white dark:bg-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Parça toplamı</span>
            <span className="tabular-nums">{formatTRY(partsSum)}</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-slate-300">
            <span>İşçilik</span>
            <span className="tabular-nums">{formatTRY(num(laborCost))}</span>
          </div>
          {num(discount) > 0 && (
            <div className="mt-1 flex items-center justify-between text-xs text-emerald-300">
              <span>İndirim</span>
              <span className="tabular-nums">-{formatTRY(num(discount))}</span>
            </div>
          )}
          <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2">
            <span className="text-sm font-semibold">Toplam</span>
            <span className="text-xl font-extrabold tabular-nums">{formatTRY(total)}</span>
          </div>
        </div>

        {!service && (
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 px-3.5 py-3 transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800/50">
            <input
              type="checkbox"
              checked={payNow}
              onChange={(e) => setPayNow(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-brand-600"
            />
            <span>
              <span className="block text-sm font-semibold">Tamamı peşin tahsil edildi</span>
              <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                İşaretlerseniz toplam tutar için otomatik nakit tahsilat kaydı oluşturulur.
              </span>
            </span>
          </label>
        )}

        {error && (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
