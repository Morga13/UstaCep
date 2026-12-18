import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, Minus, Plus, Search, Trash2, Wrench } from "lucide-react";
import { db } from "../db/db";
import { savePayment, saveService } from "../db/repo";
import {
  PAYMENT_METHODS,
  type PaymentMethod,
  type Part,
  type ServiceRecord,
} from "../types";
import { formatTRY, round2, todayISO, uid } from "../utils/format";
import {
  Button,
  Field,
  Input,
  Modal,
  Segmented,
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

/** Su arıtma işlerinde kullanılan hızlı işlem başlıkları. */
const TITLE_PRESETS = [
  "5'li set filtre değişimi",
  "Membran değişimi",
  "Pompa değişimi",
  "Basınç tankı değişimi",
  "Yıllık bakım",
  "Arıza tespiti",
];

/** Cihaz / model alanı için sık kullanılan arıtma modelleri. */
const DEVICE_PRESETS = [
  "Aqua Spring 5 Aşamalı",
  "PureLife 75 GPD",
  "WaterBox Endüstriyel 400 GPD",
  "WaterBox Duplex 300 GPD",
  "Watalina",
  "Aqua Sweet",
];

/** TekApp uyumu: cihaz kalemleri listede normal parçalardan sonra gelir. */
const DEVICE_KEYWORDS = ["watalina", "aquasweet", "depo", "sebil", "cihaz"];

function num(v: string): number {
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function isDevicePart(p: Part): boolean {
  const hay = `${p.name} ${p.category ?? ""}`.toLocaleLowerCase("tr-TR");
  return DEVICE_KEYWORDS.some((k) => hay.includes(k));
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
  const [catalogSearch, setCatalogSearch] = useState("");
  const [payNow, setPayNow] = useState(false);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("nakit");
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

  const filteredParts = useMemo(() => {
    const term = catalogSearch.trim().toLocaleLowerCase("tr-TR");
    const filtered = sortedParts.filter((p) => {
      if (!term) return true;
      const hay = `${p.name} ${p.code ?? ""} ${p.category ?? ""}`.toLocaleLowerCase("tr-TR");
      return hay.includes(term);
    });
    const normal = filtered.filter((p) => !isDevicePart(p));
    const devices = filtered.filter((p) => isDevicePart(p));
    return [...normal, ...devices];
  }, [sortedParts, catalogSearch]);

  const manualRows = rows.filter((r) => !r.partId);

  useEffect(() => {
    if (!open) return;
    setError("");
    setSaving(false);
    setCatalogSearch("");
    setPayMethod("nakit");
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

  function addRow(row: PartRow) {
    setRows((prev) => [...prev, row]);
  }

  function addManualRow() {
    addRow({ key: uid(), partId: "", name: "", qty: "1", unitPrice: "" });
  }

  function updateRow(key: string, patch: Partial<PartRow>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function removeRow(key: string) {
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  function togglePart(part: Part) {
    const existing = rows.find((r) => r.partId === part.id);
    if (existing) {
      removeRow(existing.key);
      return;
    }
    addRow({
      key: uid(),
      partId: part.id,
      name: part.name,
      qty: "1",
      unitPrice: String(part.price),
    });
  }

  function changeQty(partId: string, delta: number) {
    setRows((prev) =>
      prev.map((r) => {
        if (r.partId !== partId) return r;
        const next = Math.max(1, num(r.qty) + delta);
        return { ...r, qty: String(next) };
      }),
    );
  }

  async function submit() {
    if (saving) return;
    setError("");
    if (!customerId) {
      setError("Lütfen müşteri seçin.");
      return;
    }
    if (!title.trim()) {
      setError("Bakım başlığı zorunlu. Hazır başlıklardan birini seçebilirsiniz.");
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
          method: payMethod,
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
          : "Su arıtma işlemini, kullanılan filtre/parçaları ve ücreti girin."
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
          <Field label="İşlem / Bakım Başlığı">
            <Input
              placeholder="Örn. 5'li set filtre değişimi"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus={!service}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {TITLE_PRESETS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTitle(t)}
                  className={
                    title === t
                      ? "rounded-lg border border-brand-300 bg-brand-50 px-2 py-1 text-[11px] font-semibold text-brand-700 dark:border-brand-500/40 dark:bg-brand-500/15 dark:text-brand-300"
                      : "rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700/60"
                  }
                >
                  {t}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Cihaz / Model (opsiyonel)">
            <Input
              placeholder="Örn. Aqua Spring 5 Aşamalı"
              value={device}
              onChange={(e) => setDevice(e.target.value)}
              list="service-device-presets"
            />
            <datalist id="service-device-presets">
              {DEVICE_PRESETS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </Field>
        </div>

        {/* Katalogdan parça seçimi (TekApp tarzı) */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="label !mb-0">Katalogdan Parça / Ürün Seçimi</span>
            <Button size="sm" variant="outline" onClick={addManualRow}>
              <Plus size={14} /> Serbest Kalem
            </Button>
          </div>

          <div className="relative mb-2">
            <Search
              size={15}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
            />
            <Input
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              placeholder="Katalogda filtre, membran, pompa ara…"
              className="!py-2 pl-9 text-xs"
              aria-label="Katalogda ara"
            />
          </div>

          {sortedParts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-3.5 py-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              Katalog boş. Önce Parçalar sayfasından filtre, membran ve diğer
              parçaları ekleyin.
            </p>
          ) : filteredParts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-3.5 py-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
              "{catalogSearch}" için katalogda kayıt bulunamadı.
            </p>
          ) : (
            <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-200 bg-white dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900">
              {filteredParts.map((p) => {
                const row = rows.find((r) => r.partId === p.id);
                const selected = !!row;
                const qty = row ? num(row.qty) : 0;
                const out = p.stock <= 0;
                const critical = !out && p.stock <= p.minStock;
                const insufficient = selected && qty > p.stock;
                return (
                  <div
                    key={p.id}
                    className={
                      selected
                        ? "flex items-center justify-between gap-2 bg-brand-50/60 px-3 py-2.5 dark:bg-brand-500/10"
                        : "flex items-center justify-between gap-2 px-3 py-2.5"
                    }
                  >
                    <button
                      type="button"
                      onClick={() => togglePart(p)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      aria-pressed={selected}
                    >
                      <span
                        className={
                          selected
                            ? "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-brand-600 bg-brand-600 text-white dark:border-brand-500 dark:bg-brand-500"
                            : "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-slate-300 dark:border-slate-600"
                        }
                      >
                        {selected && <Check size={13} />}
                      </span>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {p.name}
                          </span>
                          {p.category && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              {p.category}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                          <span className="font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                            {formatTRY(p.price)}
                          </span>
                          {p.code && <span className="text-slate-400">{p.code}</span>}
                          <span
                            className={
                              out
                                ? "font-semibold text-rose-600 dark:text-rose-400"
                                : critical
                                  ? "font-semibold text-amber-600 dark:text-amber-400"
                                  : "text-slate-500 dark:text-slate-400"
                            }
                          >
                            {out ? "Tükendi" : `Stok: ${p.stock} ${p.unit}`}
                          </span>
                        </span>
                        {insufficient && (
                          <span className="mt-0.5 block text-[11px] font-medium text-amber-600 dark:text-amber-400">
                            Stok yetersiz: mevcut {p.stock} {p.unit}. Stok 0'a düşecek.
                          </span>
                        )}
                      </span>
                    </button>

                    {selected && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => changeQty(p.id, -1)}
                          className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-slate-700 transition hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                          aria-label={`${p.name} adedini azalt`}
                        >
                          <Minus size={13} />
                        </button>
                        <span className="w-6 text-center text-xs font-bold tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => changeQty(p.id, 1)}
                          className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-slate-700 transition hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                          aria-label={`${p.name} adedini artır`}
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Seçilen parçalar kayıt anında stoktan düşülür. Fiyatı değiştirmek
            için serbest kalem kullanın.
          </p>
        </div>

        {/* Serbest kalemler */}
        {manualRows.length > 0 && (
          <div className="space-y-2">
            <span className="label !mb-0">Serbest Kalemler</span>
            {manualRows.map((r) => (
              <div
                key={r.key}
                className="flex flex-wrap items-start gap-2 rounded-2xl border border-slate-200 bg-slate-50/60 p-2.5 dark:border-slate-700 dark:bg-slate-800/40"
              >
                <div className="min-w-[140px] flex-1">
                  <Input
                    value={r.name}
                    onChange={(e) => updateRow(r.key, { name: e.target.value })}
                    placeholder="Ürün / hizmet adı"
                    className="!py-2 text-xs"
                    aria-label="Serbest kalem adı"
                  />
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
                      onChange={(e) => updateRow(r.key, { unitPrice: e.target.value })}
                      className="!py-2 text-right text-xs"
                      aria-label="Birim fiyat"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeRow(r.key)}
                    className="mb-0.5 rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                    aria-label="Kalemi kaldır"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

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

        <Field label="Açıklama / Not (opsiyonel)">
          <Textarea
            rows={2}
            placeholder="TDS ölçümü, değişen filtreler, müşteriye not…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>

        {/* Toplam */}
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

        {/* Ödeme durumu (TekApp tarzı) */}
        {!service && (
          <div className="space-y-2">
            <span className="label !mb-0">Ödeme Durumu</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPayNow(true)}
                className={
                  payNow
                    ? "flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-700 dark:border-emerald-700/50 dark:bg-emerald-900/30 dark:text-emerald-400"
                    : "flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
                }
              >
                <span
                  className={
                    payNow
                      ? "h-2 w-2 rounded-full bg-emerald-500"
                      : "h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600"
                  }
                />
                Peşin Ödendi
              </button>
              <button
                type="button"
                onClick={() => setPayNow(false)}
                className={
                  !payNow
                    ? "flex items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 py-2.5 text-xs font-bold text-rose-700 dark:border-rose-700/50 dark:bg-rose-900/30 dark:text-rose-400"
                    : "flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
                }
              >
                <span
                  className={
                    !payNow
                      ? "h-2 w-2 rounded-full bg-rose-500"
                      : "h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600"
                  }
                />
                Borç Kaydı (Ödeme Bekliyor)
              </button>
            </div>
            {payNow && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3 dark:border-emerald-700/40 dark:bg-emerald-900/20">
                <p className="mb-2 text-xs text-emerald-800 dark:text-emerald-300">
                  Toplam {formatTRY(total)} için otomatik tahsilat kaydı oluşturulur.
                </p>
                <Field label="Ödeme Yöntemi">
                  <Segmented<PaymentMethod>
                    value={payMethod}
                    onChange={setPayMethod}
                    options={PAYMENT_METHODS.map((m) => ({
                      value: m.value,
                      label: m.label,
                    }))}
                  />
                </Field>
              </div>
            )}
          </div>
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
