import { useMemo, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  BarChart3,
  Download,
  FileJson,
  FileSpreadsheet,
  HardDriveDownload,
  HardDriveUpload,
  Package,
  TrendingUp,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import { db } from "../db/db";
import { buildBackup, restoreBackup, setSetting } from "../db/repo";
import { exportExcelFile, type ExcelData } from "../utils/excel";
import {
  backupFileName,
  downloadText,
  parseBackup,
} from "../utils/backup";
import {
  allCustomerBalances,
  monthlyIncome,
  monthIncome,
  serviceTotals,
  statusLabel,
  totalReceivables,
  type ServiceStatus,
} from "../utils/calc";
import { formatTRY, formatTRYShort } from "../utils/format";
import { IncomeChart } from "../components/IncomeChart";
import {
  Badge,
  Button,
  Card,
  useConfirm,
  useToast,
} from "../components/ui";

export function Reports() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);

  const customers = useLiveQuery(() => db.customers.toArray(), []) ?? [];
  const services = useLiveQuery(() => db.services.toArray(), []) ?? [];
  const payments = useLiveQuery(() => db.payments.toArray(), []) ?? [];
  const parts = useLiveQuery(() => db.parts.toArray(), []) ?? [];
  const reminders = useLiveQuery(() => db.reminders.toArray(), []) ?? [];

  const data: ExcelData = useMemo(
    () => ({ customers, parts, services, payments }),
    [customers, parts, services, payments],
  );

  const income = monthIncome(payments);
  const receivables = totalReceivables(customers, services, payments);
  const chart = monthlyIncome(payments, 6);
  const totalCollected = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const totalCharged = services.reduce(
    (s, x) => s + serviceTotals(x, payments).total,
    0,
  );
  const stockValue = parts.reduce(
    (s, p) => s + (Number(p.stock) || 0) * (Number(p.cost) || 0),
    0,
  );
  const statusCounts = useMemo(() => {
    const c: Record<ServiceStatus, number> = { paid: 0, partial: 0, open: 0 };
    for (const s of services) c[serviceTotals(s, payments).status]++;
    return c;
  }, [services, payments]);
  const topDebtors = useMemo(
    () =>
      allCustomerBalances(customers, services, payments)
        .filter((b) => b.balance > 0)
        .sort((a, b) => b.balance - a.balance)
        .slice(0, 5)
        .map((b) => ({
          name: customers.find((c) => c.id === b.customerId)?.name ?? "-",
          ...b,
        })),
    [customers, services, payments],
  );

  async function handleExcel() {
    try {
      await exportExcelFile(data);
      toast("Excel raporu indirildi.");
    } catch {
      toast("Excel raporu oluşturulamadı.", "error");
    }
  }

  async function handleJsonBackup() {
    try {
      const backup = await buildBackup();
      downloadText(
        backupFileName(),
        JSON.stringify(backup, null, 2),
        "application/json",
      );
      await setSetting("lastBackupAt", String(Date.now()));
      toast("JSON yedeği indirildi.");
    } catch {
      toast("Yedek oluşturulamadı.", "error");
    }
  }

  async function handleRestoreFile(file: File) {
    try {
      const text = await file.text();
      const backup = parseBackup(text);
      const ok = await confirm({
        title: "Yedek geri yüklensin mi?",
        message: `Bu işlem mevcut tüm verilerinizi yedekteki verilerle değiştirecek. Yedekte ${backup.customers.length} müşteri, ${backup.services?.length ?? 0} bakım ve ${backup.payments?.length ?? 0} tahsilat var. Bu işlem geri alınamaz.`,
        confirmLabel: "Geri Yükle",
        danger: true,
      });
      if (!ok) return;
      await restoreBackup(backup);
      toast("Yedek başarıyla geri yüklendi.");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Yedek geri yüklenemedi.", "error");
    }
  }

  const stats = [
    {
      label: "Toplam Tahsilat",
      value: formatTRY(totalCollected),
      icon: Wallet,
      cls: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
    },
    {
      label: "Toplam Bakım Bedeli",
      value: formatTRY(totalCharged),
      icon: Wrench,
      cls: "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300",
    },
    {
      label: "Bekleyen Alacak",
      value: formatTRY(receivables),
      icon: TrendingUp,
      cls: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
    },
    {
      label: "Stok Değeri (Alış)",
      value: formatTRY(stockValue),
      icon: Package,
      cls: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
    },
  ];

  return (
    <div className="space-y-5">
      <div className="animate-fade-up">
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Raporlar & Yedek</h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Excel raporu indirin veya tüm verilerinizi yedekleyin.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Excel export */}
        <Card className="animate-fade-up p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <FileSpreadsheet size={22} />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold tracking-tight">Excel Raporu İndir</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                Müşteriler, bakımlar, tahsilatlar ve parçalar ayrı sayfalarda tek bir
                <code className="mx-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">.xlsx</code>
                dosyasında.
              </p>
            </div>
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-500 dark:text-slate-400">
            <li className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
              Müşteriler · <b className="text-slate-800 dark:text-slate-100">{customers.length}</b>
            </li>
            <li className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
              Bakımlar · <b className="text-slate-800 dark:text-slate-100">{services.length}</b>
            </li>
            <li className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
              Tahsilatlar · <b className="text-slate-800 dark:text-slate-100">{payments.length}</b>
            </li>
            <li className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
              Parçalar · <b className="text-slate-800 dark:text-slate-100">{parts.length}</b>
            </li>
          </ul>
          <Button className="mt-4 w-full sm:w-auto" onClick={handleExcel}>
            <Download size={16} /> Excel (.xlsx) İndir
          </Button>
        </Card>

        {/* JSON backup */}
        <Card className="animate-fade-up p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
              <FileJson size={22} />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold tracking-tight">Tam Yedek (JSON)</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                Müşteri, bakım, tahsilat, parça, hatırlatıcı ve ayarların tamamı tek
                dosyada. Başka cihaza taşımak için geri yükleyin.
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={handleJsonBackup}>
              <HardDriveDownload size={16} /> Yedek İndir
            </Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <HardDriveUpload size={16} /> Yedekten Geri Yükle
            </Button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-amber-700 dark:text-amber-300">
            Geri yükleme mevcut tüm verilerin üzerine yazar. Önce güncel yedek almanız
            önerilir.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleRestoreFile(f);
              e.target.value = "";
            }}
          />
        </Card>
      </div>

      {/* Summary */}
      <div className="animate-fade-up grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="p-4">
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${s.cls}`}>
                <Icon size={18} />
              </span>
              <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                {s.label}
              </p>
              <p className="mt-0.5 text-lg font-extrabold tracking-tight tabular-nums">
                {s.value}
              </p>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="animate-fade-up p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="section-title">Son 6 Ay Tahsilat</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Bu ay {formatTRY(income.thisMonth)} · Geçen ay {formatTRY(income.lastMonth)}
              </p>
            </div>
            <Badge tone="brand">
              <BarChart3 size={12} /> Toplam{" "}
              {formatTRYShort(chart.reduce((s, c) => s + c.amount, 0))}
            </Badge>
          </div>
          <IncomeChart data={chart} height={190} />
        </Card>

        <div className="animate-fade-up space-y-5 lg:col-span-2">
          <Card className="p-5">
            <h2 className="section-title mb-3">Bakım Durumları</h2>
            <div className="space-y-2.5">
              {(
                [
                  ["paid", "Ödendi", "bg-emerald-500"],
                  ["partial", "Kısmi", "bg-amber-500"],
                  ["open", "Açık", "bg-rose-500"],
                ] as [ServiceStatus, string, string][]
              ).map(([status, , color]) => {
                const count = statusCounts[status];
                const pct = services.length ? Math.round((count / services.length) * 100) : 0;
                return (
                  <div key={status}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-semibold">{statusLabel(status)}</span>
                      <span className="text-slate-500 tabular-nums dark:text-slate-400">
                        {count} · %{pct}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="section-title mb-3">En Yüksek Alacaklar</h2>
            {topDebtors.length === 0 ? (
              <p className="rounded-xl bg-emerald-50 px-3 py-3 text-sm font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                Bekleyen alacak yok.
              </p>
            ) : (
              <ul className="space-y-2">
                {topDebtors.map((d) => (
                  <li key={d.customerId} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-semibold">{d.name}</span>
                    <span className="shrink-0 font-bold text-rose-600 tabular-nums dark:text-rose-400">
                      {formatTRY(d.balance)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Card className="animate-fade-up p-5">
        <h2 className="section-title mb-3">Veri Özeti</h2>
        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
          <div className="rounded-xl bg-slate-50 px-3.5 py-3 dark:bg-slate-800/60">
            <Users size={16} className="mb-1.5 text-slate-400" />
            <p className="text-lg font-extrabold tabular-nums">{customers.length}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Müşteri</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3.5 py-3 dark:bg-slate-800/60">
            <Wrench size={16} className="mb-1.5 text-slate-400" />
            <p className="text-lg font-extrabold tabular-nums">{services.length}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Bakım</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3.5 py-3 dark:bg-slate-800/60">
            <Wallet size={16} className="mb-1.5 text-slate-400" />
            <p className="text-lg font-extrabold tabular-nums">{payments.length}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Tahsilat</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3.5 py-3 dark:bg-slate-800/60">
            <Package size={16} className="mb-1.5 text-slate-400" />
            <p className="text-lg font-extrabold tabular-nums">{parts.length}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Parça</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3.5 py-3 dark:bg-slate-800/60">
            <FileJson size={16} className="mb-1.5 text-slate-400" />
            <p className="text-lg font-extrabold tabular-nums">{reminders.length}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Hatırlatıcı</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
