import { describe, expect, it } from "vitest";
import {
  formatDateTR,
  formatDateTimeTR,
  formatPhone,
  formatTRY,
  formatTRYShort,
  initials,
  isValidPhone,
  mapsLink,
  monthKey,
  monthLabel,
  normalizePhone,
  relativeDateLabel,
  round2,
  todayISO,
  truncate,
  whatsappLink,
} from "./format";

describe("telefon yardımcıları", () => {
  it("numarayı 10 haneye indirger", () => {
    expect(normalizePhone("0555 123 45 67")).toBe("5551234567");
    expect(normalizePhone("+90 (555) 123-45-67")).toBe("5551234567");
    expect(normalizePhone("905551234567")).toBe("5551234567");
  });

  it("geçerli TR cep numaralarını kabul eder", () => {
    expect(isValidPhone("0555 123 45 67")).toBe(true);
    expect(isValidPhone("+90 532 111 22 33")).toBe(true);
    expect(isValidPhone("0212 123 45 67")).toBe(true);
    expect(isValidPhone("12345")).toBe(false);
    expect(isValidPhone("0555 123 45 6a")).toBe(false);
  });

  it("numarayı okunur biçime çevirir", () => {
    expect(formatPhone("5551234567")).toBe("0555 123 45 67");
    expect(formatPhone("0555 123 45 67")).toBe("0555 123 45 67");
    expect(formatPhone("kısa")).toBe("kısa");
  });

  it("WhatsApp linki üretir", () => {
    expect(whatsappLink("0555 123 45 67")).toBe("https://wa.me/905551234567");
  });

  it("harita linki adresi kodlar", () => {
    expect(mapsLink("Moda Cad. 12")).toContain("google.com/maps/search");
    expect(mapsLink("Moda Cad. 12")).toContain("Moda%20Cad.%2012");
  });
});

describe("tarih ve tutar biçimleri", () => {
  it("TRY tutarını Türkçe biçimde yazar", () => {
    expect(formatTRY(1234.5)).toBe("1.234,50 ₺");
    expect(formatTRY(0)).toBe("0,00 ₺");
    expect(formatTRY(Number.NaN)).toBe("0,00 ₺");
  });

  it("kısa TRY biçimi kuruşu gerekince gösterir", () => {
    expect(formatTRYShort(1250)).toBe("1.250 ₺");
    expect(formatTRYShort(1250.5)).toBe("1.250,50 ₺");
  });

  it("yuvarlamayı 2 haneye yapar", () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(10.129)).toBe(10.13);
  });

  it("yerel ISO tarih üretir", () => {
    expect(todayISO(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("ISO tarihi Türkçe yazar", () => {
    expect(formatDateTR("2026-03-09")).toBe("9 Mar 2026");
    expect(formatDateTR("bozuk")).toBe("bozuk");
  });

  it("tarih-saat biçimi üretir", () => {
    const d = new Date(2026, 11, 16, 9, 5);
    expect(formatDateTimeTR(d.getTime())).toBe("16 Ara 2026 09:05");
  });

  it("göreli gün etiketi verir", () => {
    const now = new Date(2026, 5, 15, 14, 0);
    expect(relativeDateLabel("2026-06-15", now)).toBe("Bugün");
    expect(relativeDateLabel("2026-06-16", now)).toBe("Yarın");
    expect(relativeDateLabel("2026-06-14", now)).toBe("Dün");
    expect(relativeDateLabel("2026-06-18", now)).toBe("3 gün sonra");
    expect(relativeDateLabel("2026-06-12", now)).toBe("3 gün önce");
    expect(relativeDateLabel("2026-07-01", now)).toBe("1 Tem 2026");
  });

  it("ay anahtarı ve etiketi üretir", () => {
    expect(monthKey(new Date(2026, 1, 3))).toBe("2026-02");
    expect(monthKey("2026-11-20")).toBe("2026-11");
    expect(monthLabel("2026-02")).toBe("Şub 26");
  });
});

describe("metin yardımcıları", () => {
  it("baş harfleri alır", () => {
    expect(initials("Ahmet Yılmaz")).toBe("AY");
    expect(initials("  elif ")).toBe("E");
    expect(initials("")).toBe("?");
  });

  it("uzun metni kısaltır", () => {
    expect(truncate("merhaba dünya", 8)).toBe("merhaba…");
    expect(truncate("kısa", 10)).toBe("kısa");
  });
});
