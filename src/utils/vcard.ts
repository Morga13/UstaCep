import { normalizePhone } from "./format";

export interface VCardContact {
  name: string;
  phone: string;
  address?: string;
  note?: string;
}

/**
 * Basit vCard (VCF) ayristirici. Rehber uygulamalarinin disa aktardigi
 * .vcf dosyalarindan ad + telefon cikarir. Katlanmis satirlari birlestirir.
 */
export function parseVCards(text: string): VCardContact[] {
  const unfolded = (text || "")
    .replace(/\r\n/g, "\n")
    .replace(/=\n/g, "")
    .replace(/\n[ \t]+/g, "");
  const cards = unfolded.split(/BEGIN:VCARD/i).slice(1);
  const contacts: VCardContact[] = [];
  const seen = new Set<string>();

  for (const card of cards) {
    const body = card.split(/END:VCARD/i)[0] ?? "";
    const lines = body.split("\n").map((l) => l.trim()).filter(Boolean);
    let name = "";
    let fallbackName = "";
    const phones: string[] = [];
    let address = "";
    let note = "";

    for (const line of lines) {
      const [rawKey, ...rest] = line.split(":");
      const value = rest.join(":").trim();
      if (!rawKey || !value) continue;
      const key = rawKey.toUpperCase().split(";")[0];
      if (key === "FN") {
        name = decodeVCardValue(value);
      } else if (key === "N" && !fallbackName) {
        const parts = value.split(";").map(decodeVCardValue).filter(Boolean);
        // N: Soyad;Ad;... -> Ad Soyad
        fallbackName = [parts[1], parts[0]].filter(Boolean).join(" ").trim();
      } else if (key === "TEL") {
        const digits = normalizePhone(value);
        if (digits.length >= 10) phones.push(digits);
      } else if (key === "ADR") {
        const parts = value.split(";").map(decodeVCardValue).filter(Boolean);
        if (parts.length) address = parts.slice(-3).join(" ");
      } else if (key === "NOTE") {
        note = decodeVCardValue(value);
      }
    }

    const displayName = (name || fallbackName).trim();
    if (!displayName || phones.length === 0) continue;
    const phone = phones[0];
    const dedupeKey = `${phone}|${displayName.toLocaleLowerCase("tr-TR")}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    contacts.push({
      name: displayName,
      phone,
      address: address || undefined,
      note: note || undefined,
    });
  }
  return contacts;
}

function decodeVCardValue(value: string): string {
  return value
    .replace(/\\n/gi, " ")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .trim();
}
