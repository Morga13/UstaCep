import type { BackupData } from "../types";

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadText(filename: string, text: string, mime: string): void {
  downloadBlob(filename, new Blob([text], { type: mime }));
}

export function parseBackup(text: string): BackupData {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Dosya geçerli bir JSON değil.");
  }
  const d = data as Partial<BackupData>;
  if (!d || d.app !== "ustacep" || !Array.isArray(d.customers)) {
    throw new Error("Bu dosya bir UstaCep yedeği değil.");
  }
  if (
    !Array.isArray(d.services) ||
    !Array.isArray(d.payments) ||
    !Array.isArray(d.parts) ||
    !Array.isArray(d.reminders)
  ) {
    throw new Error("Yedek dosyası eksik veya bozuk.");
  }
  return d as BackupData;
}

export function backupFileName(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `UstaCep_Yedek_${y}-${m}-${d}.json`;
}
