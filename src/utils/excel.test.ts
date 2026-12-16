import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { buildWorkbook, readCustomersFromSpreadsheet, type ExcelData } from "./excel";

const data: ExcelData = {
  customers: [
    {
      id: "c1",
      name: "Ahmet Yılmaz",
      phone: "5551234567",
      district: "Kadıköy",
      city: "İstanbul",
      createdAt: 1,
      updatedAt: 1,
    },
  ],
  services: [
    {
      id: "s1",
      customerId: "c1",
      title: "Kombi bakımı",
      device: "Vaillant",
      date: "2026-02-01",
      laborCost: 500,
      parts: [{ partId: "p1", name: "Pompa", qty: 1, unitPrice: 1000 }],
      discount: 50,
      createdAt: 1,
      updatedAt: 1,
    },
  ],
  payments: [
    {
      id: "pay1",
      customerId: "c1",
      serviceId: "s1",
      amount: 1450,
      date: "2026-02-01",
      method: "nakit",
      createdAt: 1,
    },
  ],
  parts: [
    {
      id: "p1",
      name: "Pompa",
      code: "SRK-25",
      unit: "Adet",
      price: 1000,
      cost: 600,
      stock: 4,
      minStock: 2,
      createdAt: 1,
      updatedAt: 1,
    },
  ],
};

describe("Excel raporu", () => {
  it("dört sayfalı çalışma kitabı üretir", async () => {
    const wb = await buildWorkbook(data);
    expect(wb.SheetNames).toEqual(["Müşteriler", "Bakımlar", "Tahsilatlar", "Parçalar"]);
  });

  it("müşteri sayfasında bakiye hesaplanır", async () => {
    const wb = await buildWorkbook(data);
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets["Müşteriler"]);
    expect(rows[0]["Ad Soyad"]).toBe("Ahmet Yılmaz");
    expect(rows[0]["Cari Bakiye"]).toBe(0);
  });

  it("bakım sayfasında toplam ve durum yazar", async () => {
    const wb = await buildWorkbook(data);
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets["Bakımlar"]);
    expect(rows[0]["Toplam"]).toBe(1450);
    expect(rows[0]["Kalan"]).toBe(0);
    expect(rows[0]["Durum"]).toBe("Ödendi");
  });

  it("müşteri tablosunu Excel/CSV'den okur", async () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      ["Ad Soyad", "Telefon", "Adres"],
      ["Elif Demir", "0505 987 65 43", "Beşiktaş"],
      ["Mehmet Kaya", "544 111 22 33", ""],
      ["", "555", ""],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Sayfa1");
    const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
    const rows = await readCustomersFromSpreadsheet(buf);
    expect(rows).toEqual([
      { name: "Elif Demir", phone: "5059876543", address: "Beşiktaş", note: undefined },
      { name: "Mehmet Kaya", phone: "5441112233", address: undefined, note: undefined },
      { name: "", phone: "555", address: undefined, note: undefined },
    ]);
  });
});
