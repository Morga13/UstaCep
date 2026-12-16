import { useLiveQuery } from "dexie-react-hooks";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  CalendarClock,
  Package,
  Plus,
  Receipt,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import { db } from "../db/db";
import { loadDemoData } from "../db/repo";
import { navigate } from "../router";
import {
  customerBalance,
  monthlyIncome,
  monthIncome,
  serviceTotals,
  statusLabel,
  totalReceivables,
  type ServiceStatus,
} from "../utils/calc";
import {
  formatDateTR,
  formatTRY,
  formatTRYShort,
  relativeDateLabel,
  todayISO,
} from "../utils/format";
import { IncomeChart } from "../components/IncomeChart";
import { Badge, Button, Card, EmptyState, useConfirm, useToast } from "../components/ui";

const STATUS_TONE: Record<ServiceStatus, "green" | "amber" | "rose"> = {
  paid: "green",
  partial: "amber",
  open: "rose",
};

function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 6) return "İyi geceler";
  if (h < 12) return "Günaydın";
  if (h < 18) return "İyi günler";
  return "İyi akşamlar";
}

export function Dashboard() {
  const customers = useLiveQuery(() => db.customers.toArray(), []) ?? [];
  const services = useLiveQuery(() => db.services.toArray(), []) ?? [];
  const payments = useLiveQuery(() => db.payments.toArray(), []) ?? [];
  const parts = useLiveQuery(() => db.parts.toArray(), []) ?? [];
  const reminders = useLiveQuery(() => db.reminders.toArray(), []) ?? [];
  const businessName =
    useLiveQuery(async () => (await db.settings.get("businessName"))?.value, []) ??
    "UstaCep";

  const { toast } = useToast();
  const confirm = useConfirm();

  const income = monthIncome(payments);
  const receivables = totalReceivables(customers, services, payments);
  const lowStock = parts.filter((p) => p.stock <= p.minStock);
  const chart = monthlyIncome(payments, 6);
  const nameOf = new Map(customers.map((c) => [c.id, c.name]));
  const recent = services
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .slice(0, 5);
  const upcoming = reminders
    .filter((r) => !r.done)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4);
  const openCount = services.filter(
    (s) => serviceTotals(s, payments).status !== "paid",
  ).length;
  const delta =
    income.lastMonth > 0
      ? Math.round(((income.thisMonth - income.lastMonth) / income.lastMonth) * 100)
      : null;
  const isEmpty = customers.length === 0 && services.length === 0 && parts.length === 0;

  async function tryDemo() {
    const ok = await confirm({
      title: "Örnek veriler yüklensin mi?",
      message:
        "Birkaç örnek müşteri, bakım, tahsilat ve parça eklenecek. Daha sonra Ayarlar'dan silebilirsiniz.",
      confirmLabel: "Örnek Verileri Yükle",
    });
    if (!ok) return;
    await loadDemoData();
    toast("Örnek veriler yüklendi.");
  }

  return (
    <div className="space-y-5">
      <div className="animate-fade-up flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {greeting()}, hoş geldiniz
          </p>
          <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl dark:text-white">
            {businessName} Paneli
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {formatDateTR(todayISO())} · Bugünkü durum özeti
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate("/customers?new=1")}>
            <Users size={15} /> Yeni Müşteri
          </Button>
          <Button size="sm" onClick={() => navigate("/services?new=1")}>
            <Plus size={15} /> Yeni Bakım
          </Button>
        </div>
      </div>

      {isEmpty ? (
        <Card className="animate-fade-up overflow-hidden">
          <div className="relative px-6 py-10 text-center sm:px-10 sm:py-14">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_220px_at_50%_0%,rgba(99,102,241,0.16),transparent)]" />
            <div className="relative mx-auto max-w-lg">
              <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-sky-500 text-white shadow-lg shadow-brand-600/30">
                <Sparkles size={26} />
              </span>
              <h2 className="text-xl font-extrabold tracking-tight md:text-2xl">
                İşiniz tek uygulamada düzenli kalsın
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                Müşteri kayıtları, bakımlar, stok takibi ve tahsilatları tek ekrandan
                yönetin. Verileriniz çevrimdışı olarak bu cihazda saklanır.
              </p>
              <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
                <Button onClick={() => navigate("/customers?new=1")}>
                  <Plus size={17} /> İlk Müşterimi Ekle
                </Button>
                <Button variant="outline" onClick={tryDemo}>
                  <Sparkles size={16} /> Örnek Verilerle Dene
                </Button>
              </div>
            </div>
          </div>
        </Card>
      ) : (
        <>
          {/* Stat cards */}
          <div className="animate-fade-up grid grid-cols-2 gap-3 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => navigate("/finance")}
              className="card p-4 text-left transition hover:border-brand-300 dark:hover:border-brand-700"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <TrendingUp size={18} />
                </span>
                {delta !== null && (
                  <span
                    className={
                      delta >= 0
                        ? "inline-flex items-center gap-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400"
                        : "inline-flex items-center gap-0.5 text-xs font-bold text-rose-600 dark:text-rose-400"
                    }
                  >
                    {delta >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                    {Math.abs(delta)}%
                  </span>
                )}
              </div>
              <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                Bu Ay Tahsilat
              </p>
              <p className="mt-0.5 text-xl font-extrabold tracking-tight tabular-nums">
                {formatTRY(income.thisMonth)}
              </p>
            </button>

            <button
              type="button"
              onClick={() => navigate("/finance")}
              className="card p-4 text-left transition hover:border-brand-300 dark:hover:border-brand-700"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">
                <Wallet size={18} />
              </span>
              <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                Toplam Alacak
              </p>
              <p className="mt-0.5 text-xl font-extrabold tracking-tight text-rose-600 tabular-nums dark:text-rose-400">
                {formatTRY(receivables)}
              </p>
            </button>

            <button
              type="button"
              onClick={() => navigate("/services")}
              className="card p-4 text-left transition hover:border-brand-300 dark:hover:border-brand-700"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                <Wrench size={18} />
              </span>
              <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                Açık Bakım
              </p>
              <p className="mt-0.5 text-xl font-extrabold tracking-tight tabular-nums">
                {openCount} <span className="text-sm font-semibold text-slate-400">/ {services.length}</span>
              </p>
            </button>

            <button
              type="button"
              onClick={() => navigate("/customers")}
              className="card p-4 text-left transition hover:border-brand-300 dark:hover:border-brand-700"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
                <Users size={18} />
              </span>
              <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                Kayıtlı Müşteri
              </p>
              <p className="mt-0.5 text-xl font-extrabold tracking-tight tabular-nums">
                {customers.length}
              </p>
            </button>
          </div>

          {/* Quick actions */}
          <div className="animate-fade-up grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Tahsilat Al", icon: Wallet, to: "/finance?new=1", cls: "from-emerald-500 to-teal-500" },
              { label: "Bakım Ekle", icon: Wrench, to: "/services?new=1", cls: "from-brand-600 to-indigo-500" },
              { label: "Parça Ekle", icon: Package, to: "/parts?new=1", cls: "from-amber-500 to-orange-500" },
              { label: "Hatırlatıcı", icon: Bell, to: "/reminders?new=1", cls: "from-sky-500 to-cyan-500" },
            ].map((a) => {
              const Icon = a.icon;
              return (
                <button
                  key={a.label}
                  type="button"
                  onClick={() => navigate(a.to)}
                  className="card flex items-center gap-3 p-3.5 text-left transition hover:-translate-y-0.5 hover:border-brand-300 dark:hover:border-brand-700"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${a.cls} text-white shadow-sm`}
                  >
                    <Icon size={18} />
                  </span>
                  <span className="text-sm font-bold">{a.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            {/* Chart */}
            <Card className="animate-fade-up p-5 lg:col-span-3">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="section-title">Son 6 Ay Tahsilat</h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Aylık toplam tahsilat grafiği
                  </p>
                </div>
                <Badge tone="brand">Toplam {formatTRYShort(chart.reduce((s, c) => s + c.amount, 0))}</Badge>
              </div>
              <IncomeChart data={chart} height={170} />
            </Card>

            {/* Reminders */}
            <Card className="animate-fade-up p-5 lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="section-title">Yaklaşan Hatırlatıcılar</h2>
                <button
                  type="button"
                  onClick={() => navigate("/reminders")}
                  className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                >
                  Tümü
                </button>
              </div>
              {upcoming.length === 0 ? (
                <div className="flex flex-col items-center py-6 text-center">
                  <CalendarClock size={26} className="mb-2 text-slate-300 dark:text-slate-600" />
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Planlanmış hatırlatıcı yok.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {upcoming.map((r) => {
                    const overdue = r.dueDate < todayISO();
                    const isToday = r.dueDate === todayISO();
                    return (
                      <li
                        key={r.id}
                        className="flex items-start gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60"
                      >
                        <span
                          className={
                            overdue
                              ? "mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose-500"
                              : isToday
                                ? "mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500"
                                : "mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500"
                          }
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{r.title}</p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {relativeDateLabel(r.dueDate)}
                            {r.customerId && nameOf.get(r.customerId)
                              ? ` · ${nameOf.get(r.customerId)}`
                              : ""}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            {/* Recent services */}
            <Card className="animate-fade-up overflow-hidden lg:col-span-3">
              <div className="flex items-center justify-between px-5 pt-5 pb-3">
                <h2 className="section-title">Son Bakımlar</h2>
                <button
                  type="button"
                  onClick={() => navigate("/services")}
                  className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                >
                  Tümü
                </button>
              </div>
              {recent.length === 0 ? (
                <EmptyState
                  icon={<Wrench size={24} />}
                  title="Henüz bakım kaydı yok"
                  text="İlk bakım kaydını ekleyerek cari hesabı başlatın."
                  action={
                    <Button size="sm" onClick={() => navigate("/services?new=1")}>
                      <Plus size={15} /> Bakım Ekle
                    </Button>
                  }
                />
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recent.map((s) => {
                    const t = serviceTotals(s, payments);
                    return (
                      <li key={s.id}>
                        <button
                          type="button"
                          onClick={() => navigate(`/customers/${s.customerId}`)}
                          className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                            <Receipt size={18} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{s.title}</span>
                            <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-slate-400">
                              {nameOf.get(s.customerId) ?? "Silinmiş müşteri"} · {formatDateTR(s.date)}
                            </span>
                          </span>
                          <span className="shrink-0 text-right">
                            <span className="block text-sm font-bold tabular-nums">
                              {formatTRY(t.total)}
                            </span>
                            <Badge tone={STATUS_TONE[t.status]}>{statusLabel(t.status)}</Badge>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            {/* Low stock + top debtors */}
            <div className="animate-fade-up space-y-5 lg:col-span-2">
              <Card className="p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="section-title">Kritik Stok</h2>
                  <button
                    type="button"
                    onClick={() => navigate("/parts")}
                    className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                  >
                    Parçalar
                  </button>
                </div>
                {lowStock.length === 0 ? (
                  <p className="rounded-xl bg-emerald-50 px-3 py-3 text-sm font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                    Tüm parçalar yeterli stokta.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {lowStock.slice(0, 4).map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 px-3 py-2.5 dark:bg-amber-500/10"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <AlertTriangle size={15} className="shrink-0 text-amber-600 dark:text-amber-400" />
                          <span className="truncate text-sm font-semibold">{p.name}</span>
                        </span>
                        <span className="shrink-0 text-xs font-bold text-amber-700 tabular-nums dark:text-amber-300">
                          {p.stock} / min {p.minStock}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card className="p-5">
                <h2 className="section-title mb-3">En Yüksek Alacaklar</h2>
                {customers.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">Müşteri yok.</p>
                ) : (
                  (() => {
                    const debtors = customers
                      .map((c) => ({ c, bal: customerBalance(c.id, services, payments) }))
                      .filter((x) => x.bal > 0)
                      .sort((a, b) => b.bal - a.bal)
                      .slice(0, 4);
                    if (debtors.length === 0)
                      return (
                        <p className="rounded-xl bg-emerald-50 px-3 py-3 text-sm font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                          Bekleyen alacak yok, tüm hesaplar kapalı.
                        </p>
                      );
                    return (
                      <ul className="space-y-1.5">
                        {debtors.map(({ c, bal }) => (
                          <li key={c.id}>
                            <button
                              type="button"
                              onClick={() => navigate(`/customers/${c.id}`)}
                              className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
                            >
                              <span className="truncate text-sm font-semibold">{c.name}</span>
                              <span className="shrink-0 text-sm font-bold text-rose-600 tabular-nums dark:text-rose-400">
                                {formatTRY(bal)}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    );
                  })()
                )}
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
