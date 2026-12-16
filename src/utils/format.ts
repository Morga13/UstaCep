const TRY_NUMBER = new Intl.NumberFormat("tr-TR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const MONTHS_SHORT = [
  "Oca",
  "Şub",
  "Mar",
  "Nis",
  "May",
  "Haz",
  "Tem",
  "Ağu",
  "Eyl",
  "Eki",
  "Kas",
  "Ara",
];

/** 1234.5 -> "1.234,50 ₺" */
export function formatTRY(value: number): string {
  const n = Number.isFinite(value) ? value : 0;
  return `${TRY_NUMBER.format(n)} ₺`;
}

/** Kisa tutar: 1250 -> "1.250 ₺", 1250.5 -> "1.250,50 ₺" */
export function formatTRYShort(value: number): string {
  const n = Number.isFinite(value) ? value : 0;
  const hasKurus = Math.abs(n % 1) > 0.004;
  return `${new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: hasKurus ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(n)} ₺`;
}

export function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

/** Yerel saatle bugünün ISO tarihi (YYYY-MM-DD). */
export function todayISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** YYYY-MM-DD -> yerel gece yarısı Date (saat dilimi kayması olmadan). */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return new Date(NaN);
  return new Date(y, m - 1, d);
}

export function formatDateTR(iso: string): string {
  const d = parseISODate(iso);
  if (Number.isNaN(d.getTime())) return iso || "-";
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDateTimeTR(ts: number): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "-";
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()} ${time}`;
}

export function relativeDateLabel(iso: string, now: Date = new Date()): string {
  const target = parseISODate(iso);
  if (Number.isNaN(target.getTime())) return iso;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((target.getTime() - today.getTime()) / 86400000);
  if (diff === 0) return "Bugün";
  if (diff === 1) return "Yarın";
  if (diff === -1) return "Dün";
  if (diff > 1 && diff < 7) return `${diff} gün sonra`;
  if (diff < -1 && diff > -7) return `${Math.abs(diff)} gün önce`;
  return formatDateTR(iso);
}

export function monthKey(date: Date | string): string {
  if (typeof date === "string") {
    const d = parseISODate(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  if (!y || !m) return key;
  return `${MONTHS_SHORT[m - 1]} ${String(y).slice(2)}`;
}

/** Telefonu sadece rakamlara indirger, 90/0 on ekini atar; 10 hane dondurur. */
export function normalizePhone(raw: string): string {
  let digits = (raw || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("90")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

/** TR numara: 10 hane, 2-5 arasi alan kodu. */
export function isValidPhone(raw: string): boolean {
  const digits = normalizePhone(raw);
  return /^[2-5]\d{9}$/.test(digits);
}

/** 10 haneli numarayi "0555 123 45 67" bicimine cevirir. */
export function formatPhone(raw: string): string {
  const d = normalizePhone(raw);
  if (d.length !== 10) return raw;
  return `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8, 10)}`;
}

export function whatsappLink(raw: string): string {
  return `https://wa.me/90${normalizePhone(raw)}`;
}

export function mapsLink(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function directionsLink(query: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
}

export function uid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function truncate(text: string, max = 40): string {
  const t = (text || "").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

export function initials(name: string): string {
  return (name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toLocaleUpperCase("tr-TR") ?? "")
    .join("");
}
