import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./db";
import {
  buildBackup,
  deleteCustomer,
  deletePayment,
  deleteService,
  getSettings,
  importCustomers,
  loadDemoData,
  restoreBackup,
  saveCustomer,
  savePart,
  savePayment,
  saveReminder,
  saveService,
  setSetting,
  toggleReminder,
} from "./repo";
import { customerBalance, serviceTotals } from "../utils/calc";

async function clearAll() {
  await Promise.all([
    db.customers.clear(),
    db.parts.clear(),
    db.services.clear(),
    db.payments.clear(),
    db.reminders.clear(),
    db.settings.clear(),
  ]);
}

beforeEach(async () => {
  await clearAll();
});

describe("müşteri repository", () => {
  it("müşteri ekler, düzenler ve telefonu normalize eder", async () => {
    const c = await saveCustomer({ name: " Ahmet Yılmaz ", phone: "0555 123 45 67" });
    expect(c.id).toBeTruthy();
    expect(c.name).toBe("Ahmet Yılmaz");
    expect(c.phone).toBe("5551234567");

    const updated = await saveCustomer({ ...c, name: "Ahmet Yılmaz", city: "İstanbul" });
    expect(updated.city).toBe("İstanbul");
    expect(updated.createdAt).toBe(c.createdAt);
    expect(await db.customers.count()).toBe(1);
  });

  it("müşteri silinince bakım, tahsilat ve hatırlatıcıları da silinir", async () => {
    const c = await saveCustomer({ name: "Ali Veli", phone: "5551112233" });
    const s = await saveService({
      customerId: c.id,
      title: "Bakım",
      date: "2026-01-01",
      laborCost: 100,
      parts: [],
      discount: 0,
    });
    await savePayment({
      customerId: c.id,
      serviceId: s.id,
      amount: 100,
      date: "2026-01-01",
      method: "nakit",
    });
    await saveReminder({ customerId: c.id, title: "Ara", dueDate: "2026-01-05", done: 0 });

    await deleteCustomer(c.id);
    expect(await db.customers.count()).toBe(0);
    expect(await db.services.count()).toBe(0);
    expect(await db.payments.count()).toBe(0);
    expect(await db.reminders.count()).toBe(0);
  });

  it("içe aktarmada aynı telefonu atlar", async () => {
    const res = await importCustomers([
      { name: "Bir", phone: "05551112233" },
      { name: "İki", phone: "5551112233" },
      { name: "Üç", phone: "5559998877" },
      { name: "", phone: "5554443322" },
      { name: "Kısa", phone: "123" },
    ]);
    expect(res).toEqual({ added: 2, skipped: 3 });
    expect(await db.customers.count()).toBe(2);
  });
});

describe("parça ve stok", () => {
  it("parça kaydeder ve alanları temizler", async () => {
    const p = await savePart({
      name: " Sirkülasyon Pompası ",
      code: " SRK-25 ",
      unit: "",
      price: 2400,
      cost: 1750,
      stock: 5,
      minStock: 2,
    });
    expect(p.name).toBe("Sirkülasyon Pompası");
    expect(p.code).toBe("SRK-25");
    expect(p.unit).toBe("Adet");

    const edited = await savePart({ ...p, price: 2500 });
    expect(edited.price).toBe(2500);
    expect(edited.createdAt).toBe(p.createdAt);
  });
});

describe("bakım ve stok etkileşimi", () => {
  it("katalog parçası kullanınca stoktan düşer", async () => {
    const c = await saveCustomer({ name: "Müşteri", phone: "5551112233" });
    const p = await savePart({
      name: "Pompa",
      unit: "Adet",
      price: 1000,
      cost: 600,
      stock: 5,
      minStock: 2,
    });

    const s = await saveService({
      customerId: c.id,
      title: "Pompa değişimi",
      date: "2026-02-01",
      laborCost: 500,
      parts: [{ partId: p.id, name: p.name, qty: 2, unitPrice: 1000 }],
      discount: 100,
    });

    expect((await db.parts.get(p.id))?.stock).toBe(3);
    expect(serviceTotals(s, []).total).toBe(2400);
  });

  it("stok yetersizse 0'da kalır", async () => {
    const c = await saveCustomer({ name: "Müşteri", phone: "5551112233" });
    const p = await savePart({
      name: "Pompa",
      unit: "Adet",
      price: 100,
      cost: 50,
      stock: 1,
      minStock: 0,
    });
    await saveService({
      customerId: c.id,
      title: "Bakım",
      date: "2026-02-01",
      laborCost: 0,
      parts: [{ partId: p.id, name: p.name, qty: 3, unitPrice: 100 }],
      discount: 0,
    });
    expect((await db.parts.get(p.id))?.stock).toBe(0);
  });

  it("bakım düzenlenince stok farkı uygulanır", async () => {
    const c = await saveCustomer({ name: "Müşteri", phone: "5551112233" });
    const p1 = await savePart({
      name: "Pompa",
      unit: "Adet",
      price: 100,
      cost: 50,
      stock: 10,
      minStock: 0,
    });
    const p2 = await savePart({
      name: "Sensör",
      unit: "Adet",
      price: 20,
      cost: 10,
      stock: 10,
      minStock: 0,
    });

    const s = await saveService({
      customerId: c.id,
      title: "Bakım",
      date: "2026-02-01",
      laborCost: 100,
      parts: [{ partId: p1.id, name: "Pompa", qty: 2, unitPrice: 100 }],
      discount: 0,
    });
    expect((await db.parts.get(p1.id))?.stock).toBe(8);

    await saveService({
      ...s,
      parts: [
        { partId: p1.id, name: "Pompa", qty: 1, unitPrice: 100 },
        { partId: p2.id, name: "Sensör", qty: 4, unitPrice: 20 },
      ],
    });
    expect((await db.parts.get(p1.id))?.stock).toBe(9);
    expect((await db.parts.get(p2.id))?.stock).toBe(6);
    expect(await db.services.count()).toBe(1);
  });

  it("bakım silinince parçalar stoğa geri eklenir", async () => {
    const c = await saveCustomer({ name: "Müşteri", phone: "5551112233" });
    const p = await savePart({
      name: "Pompa",
      unit: "Adet",
      price: 100,
      cost: 50,
      stock: 10,
      minStock: 0,
    });
    const s = await saveService({
      customerId: c.id,
      title: "Bakım",
      date: "2026-02-01",
      laborCost: 0,
      parts: [{ partId: p.id, name: "Pompa", qty: 3, unitPrice: 100 }],
      discount: 0,
    });
    expect((await db.parts.get(p.id))?.stock).toBe(7);

    await deleteService(s.id);
    expect((await db.parts.get(p.id))?.stock).toBe(10);
    expect(await db.services.count()).toBe(0);
  });

  it("silinen parça katalogdan çıkar, bakım kaydı korunur", async () => {
    const c = await saveCustomer({ name: "Müşteri", phone: "5551112233" });
    const p = await savePart({
      name: "Pompa",
      unit: "Adet",
      price: 100,
      cost: 50,
      stock: 10,
      minStock: 0,
    });
    await saveService({
      customerId: c.id,
      title: "Bakım",
      date: "2026-02-01",
      laborCost: 0,
      parts: [{ partId: p.id, name: "Pompa", qty: 1, unitPrice: 100 }],
      discount: 0,
    });
    const { deletePart } = await import("./repo");
    await deletePart(p.id);
    expect(await db.parts.count()).toBe(0);
    const [s] = await db.services.toArray();
    expect(s.parts[0].name).toBe("Pompa");
    expect(s.parts[0].unitPrice).toBe(100);
  });
});

describe("tahsilat, bakiye ve hatırlatıcı", () => {
  it("tahsilat bakiyeyi düşürür, silince geri yükselir", async () => {
    const c = await saveCustomer({ name: "Müşteri", phone: "5551112233" });
    await saveService({
      customerId: c.id,
      title: "Bakım",
      date: "2026-02-01",
      laborCost: 1000,
      parts: [],
      discount: 0,
    });

    const pay = await savePayment({
      customerId: c.id,
      amount: 400,
      date: "2026-02-01",
      method: "kart",
    });
    let [services, payments] = await Promise.all([
      db.services.toArray(),
      db.payments.toArray(),
    ]);
    expect(customerBalance(c.id, services, payments)).toBe(600);

    await deletePayment(pay.id);
    [services, payments] = await Promise.all([
      db.services.toArray(),
      db.payments.toArray(),
    ]);
    expect(customerBalance(c.id, services, payments)).toBe(1000);
  });

  it("sıfır veya negatif tahsilatı reddeder", async () => {
    await expect(
      savePayment({
        customerId: "c1",
        amount: 0,
        date: "2026-02-01",
        method: "nakit",
      }),
    ).rejects.toThrow("Tutar sıfırdan büyük olmalı.");
  });

  it("hatırlatıcıyı ekler, tamamlar ve geri açar", async () => {
    const r = await saveReminder({
      title: "Bakım hatırlatması",
      dueDate: "2026-03-01",
      done: 0,
    });
    expect(r.done).toBe(0);
    await toggleReminder(r.id);
    expect((await db.reminders.get(r.id))?.done).toBe(1);
    await toggleReminder(r.id);
    expect((await db.reminders.get(r.id))?.done).toBe(0);
  });
});

describe("yedek ve ayarlar", () => {
  it("yedek alıp geri yükler", async () => {
    await loadDemoData();
    const backup = await buildBackup();
    expect(backup.app).toBe("ustacep");
    expect(backup.customers.length).toBe(5);
    expect(backup.services.length).toBe(6);
    expect(backup.parts.length).toBe(9);
    expect(backup.payments.length).toBe(5);
    expect(backup.reminders.length).toBe(6);
    expect(backup.parts.find((p) => p.id === "demo-p3")?.stock).toBeLessThan(
      backup.parts.find((p) => p.id === "demo-p3")?.minStock ?? 0,
    );
    const s3 = backup.services.find((s) => s.id === "demo-s3");
    expect(s3 && serviceTotals(s3, backup.payments).total).toBe(2370);
    expect(customerBalance("demo-c2", backup.services, backup.payments)).toBe(500);
    expect(customerBalance("demo-c4", backup.services, backup.payments)).toBe(1000);
    expect(customerBalance("demo-c5", backup.services, backup.payments)).toBe(2730);
    expect(customerBalance("demo-c1", backup.services, backup.payments)).toBe(0);
    expect(customerBalance("demo-c3", backup.services, backup.payments)).toBe(0);
    const stockBefore = backup.parts.find((p) => p.id === "demo-p1")?.stock;

    await clearAll();
    expect(await db.customers.count()).toBe(0);

    await restoreBackup(backup);
    expect(await db.customers.count()).toBe(5);
    expect((await db.parts.get("demo-p1"))?.stock).toBe(stockBefore);
    expect(await db.payments.count()).toBe(5);
    expect(await db.reminders.count()).toBe(6);
  });

  it("geçersiz yedeği reddeder", async () => {
    await expect(
      restoreBackup({ app: "baska" } as unknown as never),
    ).rejects.toThrow("Geçersiz UstaCep yedeği.");
  });

  it("ayar okur ve yazar", async () => {
    await setSetting("businessName", "Yılmaz Tesisat");
    expect((await getSettings()).businessName).toBe("Yılmaz Tesisat");
    await setSetting("businessName", "Yeni Ad");
    expect((await getSettings()).businessName).toBe("Yeni Ad");
  });
});
