import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Wallet } from "lucide-react";
import { db } from "../db/db";
import { savePayment } from "../db/repo";
import { PAYMENT_METHODS, type PaymentMethod } from "../types";
import {
  customerBalance,
  serviceTotals,
  type ServiceTotals,
} from "../utils/calc";
import { formatTRY, todayISO } from "../utils/format";
import { Button, Field, Input, Modal, Select, Textarea, useToast } from "./ui";

export interface PaymentPrefill {
  customerId?: string;
  serviceId?: string;
}

export function PaymentModal({
  open,
  onClose,
  prefill,
}: {
  open: boolean;
  onClose: () => void;
  prefill?: PaymentPrefill;
}) {
  const { toast } = useToast();
  const customers = useLiveQuery(() => db.customers.toArray(), []) ?? [];
  const services = useLiveQuery(() => db.services.toArray(), []) ?? [];
  const payments = useLiveQuery(() => db.payments.toArray(), []) ?? [];

  const [customerId, setCustomerId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [method, setMethod] = useState<PaymentMethod>("nakit");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const sortedCustomers = useMemo(
    () => customers.slice().sort((a, b) => a.name.localeCompare(b.name, "tr")),
    [customers],
  );

  const customerServices = useMemo(() => {
    if (!customerId) return [];
    return services
      .filter((s) => s.customerId === customerId)
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((s) => ({ service: s, totals: serviceTotals(s, payments) }));
  }, [services, payments, customerId]);

  useEffect(() => {
    if (!open) return;
    const cid = prefill?.customerId ?? "";
    const sid = prefill?.serviceId ?? "";
    setCustomerId(cid);
    setServiceId(sid);
    setDate(todayISO());
    setMethod("nakit");
    setNote("");
    setError("");
    if (sid) {
      const svc = services.find((s) => s.id === sid);
      if (svc) {
        const t = serviceTotals(svc, payments);
        setAmount(t.remaining > 0 ? String(t.remaining) : "");
      } else {
        setAmount("");
      }
    } else {
      setAmount("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, prefill?.customerId, prefill?.serviceId]);

  function handleCustomerChange(nextId: string) {
    setCustomerId(nextId);
    setServiceId("");
    setAmount("");
  }

  function handleServiceChange(nextId: string) {
    setServiceId(nextId);
    const found = customerServices.find((x) => x.service.id === nextId);
    if (found && found.totals.remaining > 0) setAmount(String(found.totals.remaining));
  }

  const balance = customerId ? customerBalance(customerId, services, payments) : 0;

  async function submit() {
    const value = Number(amount.replace(",", "."));
    if (!customerId) {
      setError("Lütfen müşteri seçin.");
      return;
    }
    if (!Number.isFinite(value) || value <= 0) {
      setError("Geçerli bir tutar girin.");
      return;
    }
    try {
      await savePayment({
        customerId,
        serviceId: serviceId || undefined,
        amount: value,
        date: date || todayISO(),
        method,
        note,
      });
      toast(`${formatTRY(value)} tahsilat kaydedildi.`);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tahsilat kaydedilemedi.");
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tahsilat Ekle"
      description="Müşteriden alınan ödemeyi kaydedin."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Vazgeç
          </Button>
          <Button onClick={submit}>
            <Wallet size={16} /> Tahsilatı Kaydet
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Müşteri">
          <Select
            value={customerId}
            onChange={(e) => handleCustomerChange(e.target.value)}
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

        {customerId && (
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm dark:bg-slate-800/60">
            <span className="muted">Güncel cari bakiye</span>
            <span
              className={
                balance > 0
                  ? "font-bold text-rose-600 tabular-nums dark:text-rose-400"
                  : "font-bold text-emerald-600 tabular-nums dark:text-emerald-400"
              }
            >
              {formatTRY(balance)}
            </span>
          </div>
        )}

        {customerId && customerServices.length > 0 && (
          <Field label="Bakım Kaydı (opsiyonel)" hint="Bağlarsanız ödeme ilgili bakıma işlenir.">
            <Select
              value={serviceId}
              onChange={(e) => handleServiceChange(e.target.value)}
            >
              <option value="">Genel tahsilat (bakıma bağlama)</option>
              {customerServices.map(({ service, totals }) => (
                <option key={service.id} value={service.id}>
                  {service.date} · {service.title} · Kalan: {formatTRY(totals.remaining)}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Tutar (₺)">
            <Input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
            />
          </Field>
          <Field label="Tarih">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>

        <Field label="Ödeme Yöntemi">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PAYMENT_METHODS.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setMethod(m.value)}
                className={
                  method === m.value
                    ? "rounded-xl border-2 border-brand-500 bg-brand-50 px-2 py-2 text-xs font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                    : "rounded-xl border border-slate-200 px-2 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                }
              >
                {m.label}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Not (opsiyonel)">
          <Textarea
            rows={2}
            placeholder="Örn. kalan bakiye için elden alındı"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>

        {error && (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

export function serviceSummaryText(t: ServiceTotals): string {
  return `Toplam ${formatTRY(t.total)} · Ödenen ${formatTRY(t.paid)} · Kalan ${formatTRY(t.remaining)}`;
}
