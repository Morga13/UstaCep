import { db } from "./db";
import type {
  BackupData,
  Customer,
  ID,
  Part,
  Payment,
  Reminder,
  ServiceRecord,
  Setting,
} from "../types";
import { nextStock, stockConsumptionDelta } from "../utils/calc";
import { normalizePhone, todayISO, uid } from "../utils/format";

export type CustomerInput = Omit<Customer, "id" | "createdAt" | "updatedAt"> & {
  id?: ID;
};
export type PartInput = Omit<Part, "id" | "createdAt" | "updatedAt"> & {
  id?: ID;
};
export type ServiceInput = Omit<ServiceRecord, "id" | "createdAt" | "updatedAt"> & {
  id?: ID;
};
export type PaymentInput = Omit<Payment, "id" | "createdAt"> & { id?: ID };
export type ReminderInput = Omit<Reminder, "id" | "createdAt"> & { id?: ID };

/* ---------------------------------- Musteri --------------------------------- */

export async function saveCustomer(input: CustomerInput): Promise<Customer> {
  const now = Date.now();
  const phone = normalizePhone(input.phone);
  if (input.id) {
    const existing = await db.customers.get(input.id);
    if (!existing) throw new Error("Müşteri bulunamadı.");
    const updated: Customer = {
      ...existing,
      ...input,
      id: input.id,
      name: input.name.trim(),
      phone,
      phone2: input.phone2 ? normalizePhone(input.phone2) : undefined,
      updatedAt: now,
    };
    await db.customers.put(updated);
    return updated;
  }
  const customer: Customer = {
    ...input,
    id: uid(),
    name: input.name.trim(),
    phone,
    phone2: input.phone2 ? normalizePhone(input.phone2) : undefined,
    createdAt: now,
    updatedAt: now,
  };
  await db.customers.add(customer);
  return customer;
}

export async function deleteCustomer(id: ID): Promise<void> {
  await db.transaction(
    "rw",
    [db.customers, db.services, db.payments, db.reminders],
    async () => {
      await db.services.where("customerId").equals(id).delete();
      await db.payments.where("customerId").equals(id).delete();
      await db.reminders.where("customerId").equals(id).delete();
      await db.customers.delete(id);
    },
  );
}

/* ----------------------------------- Parca ---------------------------------- */

export async function savePart(input: PartInput): Promise<Part> {
  const now = Date.now();
  const clean: Omit<Part, "id" | "createdAt" | "updatedAt"> = {
    name: input.name.trim(),
    code: input.code?.trim() || undefined,
    category: input.category?.trim() || undefined,
    unit: input.unit?.trim() || "Adet",
    price: Number(input.price) || 0,
    cost: Number(input.cost) || 0,
    stock: Math.max(0, Number(input.stock) || 0),
    minStock: Math.max(0, Number(input.minStock) || 0),
  };
  if (input.id) {
    const existing = await db.parts.get(input.id);
    if (!existing) throw new Error("Parça bulunamadı.");
    const updated: Part = { ...existing, ...clean, id: input.id, updatedAt: now };
    await db.parts.put(updated);
    return updated;
  }
  const part: Part = { ...clean, id: uid(), createdAt: now, updatedAt: now };
  await db.parts.add(part);
  return part;
}

/** Stok hareketi: delta pozitifse stok artar, negatifse azalir (0 altina inmez). */
export async function adjustStock(id: ID, delta: number): Promise<void> {
  const part = await db.parts.get(id);
  if (!part) return;
  await db.parts.update(id, {
    stock: nextStock(part.stock, -delta),
    updatedAt: Date.now(),
  });
}

export async function deletePart(id: ID): Promise<void> {
  await db.parts.delete(id);
}

/* ----------------------------------- Bakim ---------------------------------- */

export async function saveService(input: ServiceInput): Promise<ServiceRecord> {
  const now = Date.now();
  const parts = (input.parts ?? []).map((p) => ({
    partId: p.partId,
    name: p.name.trim(),
    qty: Math.max(0, Number(p.qty) || 0),
    unitPrice: Math.max(0, Number(p.unitPrice) || 0),
  }));
  const clean = {
    customerId: input.customerId,
    title: input.title.trim(),
    device: input.device?.trim() || undefined,
    date: input.date || todayISO(),
    laborCost: Math.max(0, Number(input.laborCost) || 0),
    parts,
    discount: Math.max(0, Number(input.discount) || 0),
    note: input.note?.trim() || undefined,
  };

  return db.transaction("rw", [db.services, db.parts], async () => {
    let previousParts: ServiceRecord["parts"] | undefined;
    if (input.id) {
      const existing = await db.services.get(input.id);
      if (!existing) throw new Error("Bakım kaydı bulunamadı.");
      previousParts = existing.parts;
    }
    const consume = stockConsumptionDelta(previousParts, parts);
    for (const [partId, qty] of Object.entries(consume)) {
      const part = await db.parts.get(partId);
      if (!part) continue;
      await db.parts.update(partId, {
        stock: nextStock(part.stock, qty),
        updatedAt: now,
      });
    }
    if (input.id) {
      const previous = await db.services.get(input.id);
      if (!previous) throw new Error("Bakım kaydı bulunamadı.");
      const updated: ServiceRecord = { ...previous, ...clean, id: input.id, updatedAt: now };
      await db.services.put(updated);
      return updated;
    }
    const service: ServiceRecord = {
      ...clean,
      id: uid(),
      createdAt: now,
      updatedAt: now,
    };
    await db.services.add(service);
    return service;
  });
}

/** Bakim kaydini siler; kullanilan parcalari stoga geri ekler. */
export async function deleteService(id: ID): Promise<void> {
  await db.transaction("rw", [db.services, db.parts], async () => {
    const service = await db.services.get(id);
    if (!service) return;
    for (const [partId, qty] of Object.entries(
      stockConsumptionDelta(service.parts, []),
    )) {
      // stockConsumptionDelta(prev, []) = -prevQty, yani stok artisi
      const part = await db.parts.get(partId);
      if (!part) continue;
      await db.parts.update(partId, {
        stock: nextStock(part.stock, qty),
        updatedAt: Date.now(),
      });
    }
    await db.services.delete(id);
  });
}

/* --------------------------------- Tahsilat --------------------------------- */

export async function savePayment(input: PaymentInput): Promise<Payment> {
  const amount = Math.max(0, Number(input.amount) || 0);
  if (amount <= 0) throw new Error("Tutar sıfırdan büyük olmalı.");
  if (input.id) {
    const existing = await db.payments.get(input.id);
    if (!existing) throw new Error("Tahsilat bulunamadı.");
    const updated: Payment = {
      ...existing,
      ...input,
      id: input.id,
      amount,
      date: input.date || todayISO(),
      note: input.note?.trim() || undefined,
    };
    await db.payments.put(updated);
    return updated;
  }
  const payment: Payment = {
    ...input,
    id: uid(),
    amount,
    date: input.date || todayISO(),
    note: input.note?.trim() || undefined,
    createdAt: Date.now(),
  };
  await db.payments.add(payment);
  return payment;
}

export async function deletePayment(id: ID): Promise<void> {
  await db.payments.delete(id);
}

/* -------------------------------- Hatirlatici ------------------------------- */

export async function saveReminder(input: ReminderInput): Promise<Reminder> {
  const clean = {
    customerId: input.customerId || undefined,
    title: input.title.trim(),
    dueDate: input.dueDate || todayISO(),
    note: input.note?.trim() || undefined,
    done: input.done ? (1 as const) : (0 as const),
  };
  if (input.id) {
    const existing = await db.reminders.get(input.id);
    if (!existing) throw new Error("Hatırlatıcı bulunamadı.");
    const updated: Reminder = { ...existing, ...clean, id: input.id };
    await db.reminders.put(updated);
    return updated;
  }
  const reminder: Reminder = { ...clean, id: uid(), createdAt: Date.now() };
  await db.reminders.add(reminder);
  return reminder;
}

export async function toggleReminder(id: ID): Promise<void> {
  const r = await db.reminders.get(id);
  if (!r) return;
  await db.reminders.update(id, { done: r.done ? 0 : 1 });
}

export async function deleteReminder(id: ID): Promise<void> {
  await db.reminders.delete(id);
}

/* ---------------------------------- Ayarlar --------------------------------- */

export async function getSetting(key: string, fallback = ""): Promise<string> {
  const row = await db.settings.get(key);
  return row?.value ?? fallback;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db.settings.put({ key, value });
}

/* ------------------------------- Yedek / Yerlestirme ------------------------ */

export async function buildBackup(): Promise<BackupData> {
  const [customers, parts, services, payments, reminders, settings] =
    await Promise.all([
      db.customers.toArray(),
      db.parts.toArray(),
      db.services.toArray(),
      db.payments.toArray(),
      db.reminders.toArray(),
      db.settings.toArray(),
    ]);
  return {
    app: "ustacep",
    version: 1,
    exportedAt: new Date().toISOString(),
    customers,
    parts,
    services,
    payments,
    reminders,
    settings,
  };
}

export async function restoreBackup(data: BackupData): Promise<void> {
  if (!data || data.app !== "ustacep" || !Array.isArray(data.customers)) {
    throw new Error("Geçersiz UstaCep yedeği.");
  }
  await db.transaction(
    "rw",
    [db.customers, db.parts, db.services, db.payments, db.reminders, db.settings],
    async () => {
      await Promise.all([
        db.customers.clear(),
        db.parts.clear(),
        db.services.clear(),
        db.payments.clear(),
        db.reminders.clear(),
        db.settings.clear(),
      ]);
      await db.customers.bulkPut(data.customers ?? []);
      await db.parts.bulkPut(data.parts ?? []);
      await db.services.bulkPut(data.services ?? []);
      await db.payments.bulkPut(data.payments ?? []);
      await db.reminders.bulkPut(data.reminders ?? []);
      await db.settings.bulkPut(data.settings ?? []);
    },
  );
}

export async function wipeAll(): Promise<void> {
  await db.transaction(
    "rw",
    [db.customers, db.parts, db.services, db.payments, db.reminders],
    async () => {
      await Promise.all([
        db.customers.clear(),
        db.parts.clear(),
        db.services.clear(),
        db.payments.clear(),
        db.reminders.clear(),
      ]);
    },
  );
}

export async function importCustomers(
  rows: { name: string; phone: string; address?: string; note?: string }[],
): Promise<{ added: number; skipped: number }> {
  const existing = await db.customers.toArray();
  const knownPhones = new Set(existing.map((c) => normalizePhone(c.phone)));
  let added = 0;
  let skipped = 0;
  const now = Date.now();
  const fresh: Customer[] = [];
  for (const row of rows) {
    const name = (row.name || "").trim();
    const phone = normalizePhone(row.phone || "");
    if (!name || phone.length < 10) {
      skipped++;
      continue;
    }
    if (knownPhones.has(phone)) {
      skipped++;
      continue;
    }
    knownPhones.add(phone);
    fresh.push({
      id: uid(),
      name,
      phone,
      address: row.address?.trim() || undefined,
      note: row.note?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    });
    added++;
  }
  if (fresh.length) await db.customers.bulkAdd(fresh);
  return { added, skipped };
}

/** Ilk kullanim icin ornek veri. */
export async function loadDemoData(): Promise<void> {
  const now = Date.now();
  const day = 86400000;
  const iso = (offset: number) => todayISO(new Date(now + offset * day));
  const c = (id: string, name: string, phone: string, extra: Partial<Customer> = {}): Customer => ({
    id,
    name,
    phone,
    createdAt: now,
    updatedAt: now,
    ...extra,
  });
  const customers: Customer[] = [
    c("demo-c1", "Ahmet Yılmaz", "5321234567", { district: "Kadıköy", city: "İstanbul", address: "Moda Cad. No:12 D:4 Kadıköy/İstanbul" }),
    c("demo-c2", "Elif Demir", "5059876543", { district: "Beşiktaş", city: "İstanbul", address: "Barbaros Bulvarı No:45 Beşiktaş/İstanbul" }),
    c("demo-c3", "Mehmet Kaya", "5441112233", { district: "Ataşehir", city: "İstanbul", address: "Atatürk Mah. Meriç Cad. No:8 Ataşehir/İstanbul", note: "Kombi bakımı için düzenli müşteri" }),
    c("demo-c4", "Zeynep Çelik", "5334445566", { district: "Üsküdar", city: "İstanbul" }),
  ];
  const parts: Part[] = [
    { id: "demo-p1", name: "Kombi Sirkülasyon Pompası", code: "SRK-25", category: "Kombi", unit: "Adet", price: 2400, cost: 1750, stock: 6, minStock: 2, createdAt: now, updatedAt: now },
    { id: "demo-p2", name: "NTC Isı Sensörü", code: "NTC-10K", category: "Kombi", unit: "Adet", price: 450, cost: 260, stock: 12, minStock: 4, createdAt: now, updatedAt: now },
    { id: "demo-p3", name: "Klima Gazı R32 (1 kg)", code: "GZ-R32", category: "Klima", unit: "Kg", price: 600, cost: 380, stock: 2, minStock: 5, createdAt: now, updatedAt: now },
    { id: "demo-p4", name: "Metal Körük", code: "KRB-20", category: "Kombi", unit: "Adet", price: 320, cost: 180, stock: 15, minStock: 5, createdAt: now, updatedAt: now },
    { id: "demo-p5", name: "Klima Dış Ünite Fan Motoru", code: "FAN-9000", category: "Klima", unit: "Adet", price: 1850, cost: 1200, stock: 3, minStock: 2, createdAt: now, updatedAt: now },
  ];
  const services: ServiceRecord[] = [
    {
      id: "demo-s1", customerId: "demo-c1", title: "Kombi arıza tespiti ve pompa değişimi", device: "Vaillant ecoTEC", date: iso(-12),
      laborCost: 900, parts: [{ partId: "demo-p1", name: "Kombi Sirkülasyon Pompası", qty: 1, unitPrice: 2400 }], discount: 0,
      note: "Pompa ömrünü tamamlamıştı, yenisiyle değiştirildi.", createdAt: now, updatedAt: now,
    },
    {
      id: "demo-s2", customerId: "demo-c2", title: "Kombi yıllık bakımı", device: "Bosch Condens 2200i", date: iso(-8),
      laborCost: 650, parts: [{ partId: "demo-p4", name: "Metal Körük", qty: 1, unitPrice: 320 }], discount: 0,
      createdAt: now, updatedAt: now,
    },
    {
      id: "demo-s3", customerId: "demo-c3", title: "Klima gaz dolumu ve bakım", device: "Daikin Sensira 12000", date: iso(-3),
      laborCost: 500, parts: [{ partId: "demo-p3", name: "Klima Gazı R32 (1 kg)", qty: 1, unitPrice: 600 }], discount: 50,
      createdAt: now, updatedAt: now,
    },
    {
      id: "demo-s4", customerId: "demo-c4", title: "Klima dış ünite fan motoru değişimi", device: "Arçelik 18000", date: iso(-1),
      laborCost: 800, parts: [{ partId: "demo-p5", name: "Klima Dış Ünite Fan Motoru", qty: 1, unitPrice: 1850 }], discount: 0,
      createdAt: now, updatedAt: now,
    },
  ];
  const payments: Payment[] = [
    { id: "demo-pay1", customerId: "demo-c1", serviceId: "demo-s1", amount: 3300, date: iso(-12), method: "kart", createdAt: now },
    { id: "demo-pay2", customerId: "demo-c2", serviceId: "demo-s2", amount: 500, date: iso(-8), method: "nakit", note: "Kalan kısım hafta sonu", createdAt: now },
    { id: "demo-pay3", customerId: "demo-c3", serviceId: "demo-s3", amount: 1050, date: iso(-3), method: "havale", createdAt: now },
    { id: "demo-pay4", customerId: "demo-c1", amount: 400, date: iso(-2), method: "nakit", note: "Genel tahsilat", createdAt: now },
  ];
  const reminders: Reminder[] = [
    { id: "demo-r1", customerId: "demo-c2", title: "Elif Hanım kalan ödemeyi yapacak", dueDate: iso(2), note: "650 ₺ bakım bakiyesi için hatırlat", done: 0, createdAt: now },
    { id: "demo-r2", customerId: "demo-c3", title: "Kombi yıllık bakım hatırlatması", dueDate: iso(20), done: 0, createdAt: now },
    { id: "demo-r3", title: "Klima gazı stok siparişi ver", dueDate: iso(1), note: "Kritik seviyenin altında", done: 0, createdAt: now },
    { id: "demo-r4", customerId: "demo-c1", title: "Ahmet Bey'e bakım sonrası takip araması", dueDate: iso(-2), done: 1, createdAt: now },
  ];
  await db.transaction("rw", [db.customers, db.parts, db.services, db.payments, db.reminders], async () => {
    await db.customers.bulkPut(customers);
    await db.parts.bulkPut(parts);
    await db.services.bulkPut(services);
    await db.payments.bulkPut(payments);
    await db.reminders.bulkPut(reminders);
  });
}

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await db.settings.toArray();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export type { Setting };
