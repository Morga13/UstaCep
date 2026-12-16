import { describe, expect, it } from "vitest";
import { parseVCards } from "./vcard";

const SAMPLE = [
  "BEGIN:VCARD",
  "VERSION:3.0",
  "N:Yılmaz;Ahmet;;;",
  "FN:Ahmet Yılmaz",
  "TEL;TYPE=CELL:+90 532 123 45 67",
  "ADR;TYPE=HOME:;;Moda Cad. No:12;Kadıköy;İstanbul;;",
  "END:VCARD",
  "BEGIN:VCARD",
  "VERSION:3.0",
  "N:Demir;Elif;;;",
  "TEL;TYPE=CELL:05059876543",
  "END:VCARD",
  "BEGIN:VCARD",
  "VERSION:3.0",
  "FN:Telefonsuz Kişi",
  "END:VCARD",
  "BEGIN:VCARD",
  "VERSION:3.0",
  "FN:Ahmet Yılmaz",
  "TEL:05321234567",
  "END:VCARD",
].join("\r\n");

describe("parseVCards", () => {
  it("geçerli kartları ad ve telefonla döndürür", () => {
    const result = parseVCards(SAMPLE);
    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      name: "Ahmet Yılmaz",
      phone: "5321234567",
      address: "Moda Cad. No:12 Kadıköy İstanbul",
    });
    expect(result[1]).toMatchObject({
      name: "Elif Demir",
      phone: "5059876543",
    });
  });

  it("telefonsuz ve tekrarlı kartları atlar", () => {
    const result = parseVCards(SAMPLE);
    expect(result.map((r) => r.name)).toEqual(["Ahmet Yılmaz", "Elif Demir"]);
  });

  it("boş metinde boş dizi döndürür", () => {
    expect(parseVCards("")).toEqual([]);
    expect(parseVCards("rastgele metin")).toEqual([]);
  });

  it("FN yoksa N alanından ad üretir", () => {
    const vcf = "BEGIN:VCARD\nN:Kaya;Mehmet;;;\nTEL:05441112233\nEND:VCARD";
    expect(parseVCards(vcf)).toEqual([
      { name: "Mehmet Kaya", phone: "5441112233", address: undefined, note: undefined },
    ]);
  });
});
