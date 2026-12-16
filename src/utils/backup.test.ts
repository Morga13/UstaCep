import { describe, expect, it } from "vitest";
import { backupFileName, parseBackup } from "./backup";

describe("yedek yardımcıları", () => {
  it("geçerli yedeği okur", () => {
    const backup = {
      app: "ustacep",
      version: 1,
      exportedAt: "2026-12-16T10:00:00.000Z",
      customers: [],
      parts: [],
      services: [],
      payments: [],
      reminders: [],
      settings: [],
    };
    expect(parseBackup(JSON.stringify(backup))).toMatchObject({ app: "ustacep" });
  });

  it("bozuk JSON'da anlamlı hata verir", () => {
    expect(() => parseBackup("{bozuk")).toThrow("Dosya geçerli bir JSON değil.");
  });

  it("başka uygulamanın dosyasını reddeder", () => {
    expect(() => parseBackup(JSON.stringify({ app: "tekapp", customers: [] }))).toThrow(
      "Bu dosya bir UstaCep yedeği değil.",
    );
  });

  it("eksik koleksiyonlu yedeği reddeder", () => {
    expect(() =>
      parseBackup(JSON.stringify({ app: "ustacep", customers: [] })),
    ).toThrow("Yedek dosyası eksik veya bozuk.");
  });

  it("dosya adını tarihle üretir", () => {
    expect(backupFileName(new Date(2026, 0, 5))).toBe("UstaCep_Yedek_2026-01-05.json");
  });
});
