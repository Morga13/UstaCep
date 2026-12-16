import {
  BarChart3,
  Bell,
  ChevronRight,
  Package,
  Settings as SettingsIcon,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../db/db";
import { navigate } from "../router";
import { Logo } from "../components/Logo";
import { Card } from "../components/ui";

const LINKS = [
  {
    path: "/parts",
    label: "Parçalar & Stok",
    desc: "Katalog, stok takibi ve kritik seviye uyarıları",
    icon: Package,
    cls: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
  },
  {
    path: "/reminders",
    label: "Hatırlatıcılar",
    desc: "Bakım zamanı, ödeme ve arama hatırlatmaları",
    icon: Bell,
    cls: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
  },
  {
    path: "/reports",
    label: "Raporlar & Yedek",
    desc: "Excel raporu, JSON yedek alma ve geri yükleme",
    icon: BarChart3,
    cls: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  {
    path: "/settings",
    label: "Ayarlar",
    desc: "İşletme bilgileri, tema ve veri yönetimi",
    icon: SettingsIcon,
    cls: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  },
];

export function More() {
  const lowStock = useLiveQuery(
    () => db.parts.filter((p) => p.stock <= p.minStock).count(),
    [],
  ) ?? 0;
  const openReminders = useLiveQuery(
    () => db.reminders.filter((r) => r.done === 0).count(),
    [],
  ) ?? 0;

  return (
    <div className="space-y-4">
      <div className="animate-fade-up">
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Diğer</h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Stok, hatırlatıcı, rapor ve ayarlar
        </p>
      </div>

      <div className="space-y-2.5">
        {LINKS.map((l) => {
          const Icon = l.icon;
          const badge =
            l.path === "/parts" && lowStock > 0
              ? `${lowStock} kritik`
              : l.path === "/reminders" && openReminders > 0
                ? `${openReminders} açık`
                : null;
          return (
            <Card key={l.path} className="animate-fade-up overflow-hidden">
              <button
                type="button"
                onClick={() => navigate(l.path)}
                className="flex w-full items-center gap-3.5 px-4 py-4 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${l.cls}`}>
                  <Icon size={21} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold">{l.label}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {l.desc}
                  </span>
                </span>
                {badge && (
                  <span className="chip chip-amber shrink-0">{badge}</span>
                )}
                <ChevronRight size={18} className="shrink-0 text-slate-300 dark:text-slate-600" />
              </button>
            </Card>
          );
        })}
      </div>

      <Card className="animate-fade-up p-5">
        <div className="flex items-center gap-3">
          <Logo size={40} />
          <div>
            <p className="text-sm font-extrabold tracking-tight">
              Usta<span className="text-brand-600 dark:text-brand-400">Cep</span>
            </p>
            <p className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck size={12} className="text-emerald-500" /> Veriler cihazınızda,
              çevrimdışı çalışır
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate("/services?new=1")}
          className="btn btn-soft mt-4 w-full"
        >
          <Wrench size={16} /> Hızlı Bakım Kaydı
        </button>
      </Card>
    </div>
  );
}
