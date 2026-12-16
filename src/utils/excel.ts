import type * as XLSXType from "xlsx";
import type { Customer, Part, Payment, ServiceRecord } from "../types";
import { customerBalance, serviceTotals, statusLabel } from "./calc";
import { downloadBlob } from "./backup";
import { formatDateTR, normalizePhone, todayISO } from "./format";

export interface ExcelData {
  customers: Customer[];
  parts: Part[];
  services: ServiceRecord[];
  payments: Payment[];
}

const METHOD_LABEL: Record<string, string> = {
  nakit: "Nakit",
  kart: "Kart",
  havale: "Havale/EFT",
  diger: "Diğer",
};

type XLSXModule = typeof XLSXType;

/** xlsx kütüphanesini yalnızca rapor/içe aktarma anında yükler. */
async function loadXlsx(): Promise<XLSXModule> {
  const mod = await import("xlsx");
  return (mod.default ?? mod) as XLSXModule;
}

/** Tum veriyi birden fazla sayfali bir .xlsx dosyasina aktarir. */
export async function buildWorkbook(data: ExcelData): Promise<XLSXType.WorkBook> {
  const XLSX = await loadXlsx();
  const wb = XLSX.utils.book_new();

  const customerRows = data.customers.map((c) => ({
    "Ad Soyad": c.name,
    Telefon: c.phone,
    "Ek Telefon": c.phone2 ?? "",
    Adres: c.address ?? "",
    İlçe: c.district ?? "",
    Şehir: c.city ?? "",
    "Cari Bakiye": customerBalance(c.id, data.services, data.payments),
    Not: c.note ?? "",
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(customerRows, {
      header: ["Ad Soyad", "Telefon", "Ek Telefon", "Adres", "İlçe", "Şehir", "Cari Bakiye", "Not"],
    }),
    "Müşteriler",
  );

  const customerName = new Map(data.customers.map((c) => [c.id, c.name]));
  const serviceRows = data.services
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((s) => {
      const t = serviceTotals(s, data.payments);
      return {
        Tarih: formatDateTR(s.date),
        Müşteri: customerName.get(s.customerId) ?? "-",
        Başlık: s.title,
        Cihaz: s.device ?? "",
        "İşçilik": s.laborCost,
        "Parça Toplamı": t.partsTotal,
        İndirim: s.discount,
        Toplam: t.total,
        Ödenen: t.paid,
        Kalan: t.remaining,
        Durum: statusLabel(t.status),
        Not: s.note ?? "",
      };
    });
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(serviceRows, {
      header: ["Tarih", "Müşteri", "Başlık", "Cihaz", "İşçilik", "Parça Toplamı", "İndirim", "Toplam", "Ödenen", "Kalan", "Durum", "Not"],
    }),
    "Bakımlar",
  );

  const paymentRows = data.payments
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((p) => ({
      Tarih: formatDateTR(p.date),
      Müşteri: customerName.get(p.customerId) ?? "-",
      Tutar: p.amount,
      Yöntem: METHOD_LABEL[p.method] ?? p.method,
      Açıklama: p.note ?? "",
    }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(paymentRows, {
      header: ["Tarih", "Müşteri", "Tutar", "Yöntem", "Açıklama"],
    }),
    "Tahsilatlar",
  );

  const partRows = data.parts.map((p) => ({
    "Parça Adı": p.name,
    Kod: p.code ?? "",
    Kategori: p.category ?? "",
    Birim: p.unit,
    "Satış Fiyatı": p.price,
    "Alış Fiyatı": p.cost,
    Stok: p.stock,
    "Kritik Stok": p.minStock,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(partRows, {
      header: ["Parça Adı", "Kod", "Kategori", "Birim", "Satış Fiyatı", "Alış Fiyatı", "Stok", "Kritik Stok"],
    }),
    "Parçalar",
  );

  return wb;
}

export async function exportExcelFile(data: ExcelData): Promise<void> {
  const XLSX = await loadXlsx();
  const wb = await buildWorkbook(data);
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  downloadBlob(
    `UstaCep_Rapor_${todayISO()}.xlsx`,
    new Blob([out], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
}

/**
 * Müşteri Excel/CSV dosyasindan ad + telefon okur.
 * Beklenen basliklar: "Ad Soyad"/"Ad"/"İsim"/"Name" ve "Telefon"/"Phone"/"GSM".
 */
export async function readCustomersFromSpreadsheet(
  buffer: ArrayBuffer,
): Promise<{ name: string; phone: string; address?: string; note?: string }[]> {
  const XLSX = await loadXlsx();
  const wb = XLSX.read(buffer, { type: "array" });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return [];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], {
    defval: "",
    raw: false,
  });
  const out: { name: string; phone: string; address?: string; note?: string }[] = [];
  for (const row of rows) {
    const keys = Object.keys(row);
    const pick = (patterns: RegExp[]): string => {
      const key = keys.find((k) => patterns.some((p) => p.test(k.trim())));
      return key ? String(row[key] ?? "").trim() : "";
    };
    const name = pick([/^ad\s*soyad$/i, /^ad$/i, /isim/i, /^name$/i, /müşteri/i, /musteri/i]);
    const phone = pick([/telefon/i, /phone/i, /gsm/i, /^tel$/i, /cep/i]);
    const address = pick([/adres/i, /address/i]);
    const note = pick([/not/i, /note/i]);
    if (name || phone) {
      out.push({ name, phone: normalizePhone(phone), address: address || undefined, note: note || undefined });
    }
  }
  return out;
}
