import type { Customer, Payment, ServicePart, ServiceRecord } from "../types";
import { monthKey, monthLabel, round2 } from "./format";

export type ServiceStatus = "paid" | "partial" | "open";

export interface ServiceTotals {
  partsTotal: number;
  total: number;
  paid: number;
  remaining: number;
  status: ServiceStatus;
}

export interface CustomerBalance {
  customerId: string;
  charged: number;
  paid: number;
  balance: number;
}

export function partsTotal(parts: ServicePart[] | undefined): number {
  return round2(
    (parts ?? []).reduce(
      (sum, p) => sum + (Number(p.qty) || 0) * (Number(p.unitPrice) || 0),
      0,
    ),
  );
}

export function serviceTotal(
  service: Pick<ServiceRecord, "laborCost" | "parts" | "discount">,
): number {
  const raw =
    (Number(service.laborCost) || 0) +
    partsTotal(service.parts) -
    (Number(service.discount) || 0);
  return Math.max(0, round2(raw));
}

export function servicePaid(serviceId: string, payments: Payment[]): number {
  return round2(
    payments
      .filter((p) => p.serviceId === serviceId)
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
  );
}

export function statusFromAmounts(total: number, paid: number): ServiceStatus {
  if (paid <= 0) return "open";
  if (paid + 0.005 >= total) return "paid";
  return "partial";
}

export function serviceTotals(
  service: ServiceRecord,
  payments: Payment[],
): ServiceTotals {
  const total = serviceTotal(service);
  const paid = servicePaid(service.id, payments);
  return {
    partsTotal: partsTotal(service.parts),
    total,
    paid,
    remaining: Math.max(0, round2(total - paid)),
    status: statusFromAmounts(total, paid),
  };
}

/**
 * Musteri bakiyesi: bagli oldugu tum bakim bedelleri - tum tahsilatlar.
 * Pozitif deger = musteri borclu (cari alacak), negatif = avans/fazla odeme.
 */
export function customerBalance(
  customerId: string,
  services: ServiceRecord[],
  payments: Payment[],
): number {
  const charged = services
    .filter((s) => s.customerId === customerId)
    .reduce((sum, s) => sum + serviceTotal(s), 0);
  const paid = payments
    .filter((p) => p.customerId === customerId)
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  return round2(charged - paid);
}

export function allCustomerBalances(
  customers: Customer[],
  services: ServiceRecord[],
  payments: Payment[],
): CustomerBalance[] {
  return customers.map((c) => {
    const charged = round2(
      services
        .filter((s) => s.customerId === c.id)
        .reduce((sum, s) => sum + serviceTotal(s), 0),
    );
    const paid = round2(
      payments
        .filter((p) => p.customerId === c.id)
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    );
    return {
      customerId: c.id,
      charged,
      paid,
      balance: round2(charged - paid),
    };
  });
}

export function totalReceivables(
  customers: Customer[],
  services: ServiceRecord[],
  payments: Payment[],
): number {
  return round2(
    allCustomerBalances(customers, services, payments)
      .filter((b) => b.balance > 0)
      .reduce((sum, b) => sum + b.balance, 0),
  );
}

/**
 * Bakim kaydi eklenirken/duzenlenirken stok degisimini hesaplar.
 * Sonuc: stoktan DUSULECEK miktar (pozitif = stok azalir, negatif = stok artar).
 * Ayni parcadan birden fazla satir varsa toplanir.
 */
export function stockConsumptionDelta(
  previousParts: ServicePart[] | undefined,
  nextParts: ServicePart[] | undefined,
): Record<string, number> {
  const prev = aggregateByPart(previousParts);
  const next = aggregateByPart(nextParts);
  const ids = new Set([...Object.keys(prev), ...Object.keys(next)]);
  const result: Record<string, number> = {};
  for (const id of ids) {
    const delta = round2((next[id] ?? 0) - (prev[id] ?? 0));
    if (delta !== 0) result[id] = delta;
  }
  return result;
}

function aggregateByPart(parts: ServicePart[] | undefined): Record<string, number> {
  const map: Record<string, number> = {};
  for (const p of parts ?? []) {
    if (!p.partId) continue;
    map[p.partId] = round2((map[p.partId] ?? 0) + (Number(p.qty) || 0));
  }
  return map;
}

/** Yeni stok degerini hesaplar; 0'in altina dusmez. */
export function nextStock(currentStock: number, consume: number): number {
  return Math.max(0, round2((Number(currentStock) || 0) - consume));
}

export interface MonthPoint {
  key: string;
  label: string;
  amount: number;
}

/** Son N ayin tahsilat toplamlari (eskiden yeniye). */
export function monthlyIncome(
  payments: Payment[],
  months = 6,
  now: Date = new Date(),
): MonthPoint[] {
  const points: MonthPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    points.push({ key: monthKey(d), label: monthLabel(monthKey(d)), amount: 0 });
  }
  const index = new Map(points.map((p, i) => [p.key, i]));
  for (const p of payments) {
    if (!p.date) continue;
    const idx = index.get(p.date.slice(0, 7));
    if (idx !== undefined) {
      points[idx].amount = round2(points[idx].amount + (Number(p.amount) || 0));
    }
  }
  return points;
}

export function monthIncome(
  payments: Payment[],
  now: Date = new Date(),
): { thisMonth: number; lastMonth: number; today: number } {
  const thisKey = monthKey(now);
  const lastDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastKey = monthKey(lastDate);
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  let thisMonth = 0;
  let lastMonth = 0;
  let today = 0;
  for (const p of payments) {
    const amount = Number(p.amount) || 0;
    const key = (p.date || "").slice(0, 7);
    if (key === thisKey) thisMonth += amount;
    if (key === lastKey) lastMonth += amount;
    if ((p.date || "") === todayKey) today += amount;
  }
  return {
    thisMonth: round2(thisMonth),
    lastMonth: round2(lastMonth),
    today: round2(today),
  };
}

export function statusLabel(status: ServiceStatus): string {
  if (status === "paid") return "Ödendi";
  if (status === "partial") return "Kısmi";
  return "Açık";
}
