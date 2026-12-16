import { describe, expect, it } from "vitest";
import {
  customerBalance,
  monthlyIncome,
  monthIncome,
  nextStock,
  partsTotal,
  servicePaid,
  serviceTotal,
  serviceTotals,
  statusFromAmounts,
  stockConsumptionDelta,
  totalReceivables,
} from "./calc";
import type { Customer, Payment, ServiceRecord } from "../types";

const baseService = (
  over: Partial<ServiceRecord> = {},
): ServiceRecord => ({
  id: "s1",
  customerId: "c1",
  title: "Bakım",
  date: "2026-01-10",
  laborCost: 500,
  parts: [{ partId: "p1", name: "Parça", qty: 2, unitPrice: 100 }],
  discount: 0,
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

const payment = (over: Partial<Payment> = {}): Payment => ({
  id: "pay1",
  customerId: "c1",
  amount: 500,
  date: "2026-01-10",
  method: "nakit",
  createdAt: 1,
  ...over,
});

describe("calc", () => {
  it("parça toplamını hesaplar", () => {
    expect(
      partsTotal([
        { name: "A", qty: 2, unitPrice: 100 },
        { name: "B", qty: 1.5, unitPrice: 20 },
      ]),
    ).toBe(230);
  });

  it("bakım toplamını işçilik + parça - indirim olarak hesaplar", () => {
    const s = baseService({ laborCost: 500, discount: 50 });
    expect(serviceTotal(s)).toBe(650);
  });

  it("toplam sıfırın altına düşmez", () => {
    const s = baseService({ laborCost: 0, parts: [], discount: 99 });
    expect(serviceTotal(s)).toBe(0);
  });

  it("durum: ödenmedi, kısmi, ödendi", () => {
    expect(statusFromAmounts(100, 0)).toBe("open");
    expect(statusFromAmounts(100, 40)).toBe("partial");
    expect(statusFromAmounts(100, 100)).toBe("paid");
    expect(statusFromAmounts(100, 120)).toBe("paid");
  });

  it("bakıma bağlı tahsilatları toplar", () => {
    const payments = [
      payment({ id: "a", serviceId: "s1", amount: 200 }),
      payment({ id: "b", serviceId: "s1", amount: 150 }),
      payment({ id: "c", serviceId: "s2", amount: 999 }),
      payment({ id: "d", amount: 50 }),
    ];
    expect(servicePaid("s1", payments)).toBe(350);
  });

  it("bakım özetini çıkarır", () => {
    const t = serviceTotals(baseService({ laborCost: 500 }), [
      payment({ id: "a", serviceId: "s1", amount: 300 }),
    ]);
    expect(t).toMatchObject({
      partsTotal: 200,
      total: 700,
      paid: 300,
      remaining: 400,
      status: "partial",
    });
  });

  it("müşteri bakiyesi bakım toplamı eksi tahsilattır", () => {
    const services = [
      baseService({ id: "s1", customerId: "c1", laborCost: 500 }),
      baseService({ id: "s2", customerId: "c2", laborCost: 300, parts: [] }),
    ];
    const payments = [
      payment({ id: "a", customerId: "c1", serviceId: "s1", amount: 300 }),
      payment({ id: "b", customerId: "c1", amount: 100 }),
      payment({ id: "c", customerId: "c2", amount: 300 }),
    ];
    expect(customerBalance("c1", services, payments)).toBe(300);
    expect(customerBalance("c2", services, payments)).toBe(0);
  });

  it("toplam alacağı yalnızca borçlu müşterilerden hesaplar", () => {
    const customers: Customer[] = [
      { id: "c1", name: "A", phone: "5551112233", createdAt: 1, updatedAt: 1 },
      { id: "c2", name: "B", phone: "5551112244", createdAt: 1, updatedAt: 1 },
      { id: "c3", name: "C", phone: "5551112255", createdAt: 1, updatedAt: 1 },
    ];
    const services = [
      baseService({ id: "s1", customerId: "c1", laborCost: 500, parts: [] }),
      baseService({ id: "s2", customerId: "c2", laborCost: 100, parts: [] }),
    ];
    const payments = [payment({ id: "a", customerId: "c2", amount: 250 })];
    expect(totalReceivables(customers, services, payments)).toBe(500);
  });

  it("stok tüketim farkını parça bazında hesaplar", () => {
    const prev = [{ partId: "p1", name: "A", qty: 2, unitPrice: 10 }];
    const next = [
      { partId: "p1", name: "A", qty: 3, unitPrice: 10 },
      { partId: "p2", name: "B", qty: 1, unitPrice: 5 },
      { partId: "p2", name: "B", qty: 2, unitPrice: 5 },
    ];
    expect(stockConsumptionDelta(prev, next)).toEqual({ p1: 1, p2: 3 });
    expect(stockConsumptionDelta(next, prev)).toEqual({ p1: -1, p2: -3 });
    expect(stockConsumptionDelta(undefined, prev)).toEqual({ p1: 2 });
  });

  it("stok 0'ın altına düşmez", () => {
    expect(nextStock(5, 2)).toBe(3);
    expect(nextStock(5, 10)).toBe(0);
    expect(nextStock(5, -2)).toBe(7);
  });

  it("aylık tahsilat noktalarını üretir", () => {
    const now = new Date(2026, 5, 15);
    const payments = [
      payment({ id: "a", date: "2026-06-03", amount: 100 }),
      payment({ id: "b", date: "2026-06-20", amount: 50 }),
      payment({ id: "c", date: "2026-05-01", amount: 70 }),
      payment({ id: "d", date: "2025-01-01", amount: 999 }),
    ];
    const points = monthlyIncome(payments, 3, now);
    expect(points.map((p) => p.key)).toEqual(["2026-04", "2026-05", "2026-06"]);
    expect(points.map((p) => p.amount)).toEqual([0, 70, 150]);
  });

  it("bu ay, geçen ay ve bugün tahsilatını ayırır", () => {
    const now = new Date(2026, 0, 15);
    const payments = [
      payment({ id: "a", date: "2026-01-15", amount: 100 }),
      payment({ id: "b", date: "2026-01-02", amount: 25 }),
      payment({ id: "c", date: "2025-12-20", amount: 80 }),
    ];
    expect(monthIncome(payments, now)).toEqual({
      thisMonth: 125,
      lastMonth: 80,
      today: 100,
    });
  });
});
