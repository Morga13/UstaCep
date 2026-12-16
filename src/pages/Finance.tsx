import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Banknote,
  CreditCard,
  Landmark,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { db } from "../db/db";
import { deletePayment } from "../db/repo";
import { navigate } from "../router";
import { PAYMENT_METHODS, type PaymentMethod } from "../types";
import {
  allCustomerBalances,
  monthIncome,
  totalReceivables,
} from "../utils/calc";
import { formatDateTR, formatTRY, formatTRYShort, todayISO } from "../utils/format";
import { PaymentModal } from "../components/PaymentModal";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Segmented,
  useConfirm,
  useToast,
} from "../components/ui";

const METHOD_ICON: Record<PaymentMethod, typeof Banknote> = {
  nakit: Banknote,
  kart: CreditCard,
  havale: Landmark,
  diger: Wallet,
};

const METHOD_LABEL = new Map(PAYMENT_METHODS.map((m) => [m.value, m.label]));

type Filter = "all" | PaymentMethod;

export function Finance() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const customers = useLiveQuery(() => db.customers.toArray(), []) ?? [];
  const services = useLiveQuery(() => db.services.toArray(), []) ?? [];
  const payments = useLiveQuery(() => db.payments.toArray(), []) ?? [];

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [modalOpen, setModalOpen] = useState(false);

  const income = monthIncome(payments);
  const receivables = totalReceivables(customers, services, payments);
  const customerMap = useMemo(
    () => new Map(customers.map((c) => [c.id, c])),
    [customers],
  );
  const balances = useMemo(() => {
    const map = new Map(
      allCustomerBalances(customers, services, payments).map((b) => [
        b.customerId,
        b.balance,
      ]),
    );
    return customers
      .map((c) => ({ customer: c, balance: map.get(c.id) ?? 0 }))
      .filter((x) => x.balance > 0)
      .sort((a, b) => b.balance - a.balance);
  }, [customers, services, payments]);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = {
      all: payments.length,
      nakit: 0,
      kart: 0,
      havale: 0,
      diger: 0,
    };
    for (const p of payments) c[p.method] = (c[p.method] ?? 0) + 1;
    return c;
  }, [payments]);

  const term = query.trim().toLocaleLowerCase("tr-TR");
  const list = payments
    .filter((p) => filter === "all" || p.method === filter)
    .filter((p) => {
      if (!term) return true;
      const name = customerMap.get(p.customerId)?.name ?? "";
      return `${name} ${p.note ?? ""}`.toLocaleLowerCase("tr-TR").includes(term);
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

  async function handleDelete(id: string, amount: number) {
    const ok = await confirm({
      title: "Tahsilat silinsin mi?",
      message: `${formatTRY(amount)} tutarındaki tahsilat silinecek ve müşterinin cari bakiyesi yeniden hesaplanacak.`,
      confirmLabel: "Tahsilatı Sil",
      danger: true,
    });
    if (!ok) return;
    await deletePayment(id);
    toast("Tahsilat silindi.");
  }

  return (
    <div className="space-y-4">
      <div className="animate-fade-up flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Kasa & Cari</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Tahsilatlar ve müşteri bakiyeleri
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Plus size={16} /> Tahsilat Ekle
        </Button>
      </div>

      <div className="animate-fade-up grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Bugün Tahsilat
          </p>
          <p className="mt-1 text-xl font-extrabold tabular-nums">
            {formatTRY(income.today)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Bu Ay Tahsilat
          </p>
          <p className="mt-1 text-xl font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatTRY(income.thisMonth)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Geçen ay {formatTRYShort(income.lastMonth)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Toplam Alacak
          </p>
          <p className="mt-1 text-xl font-extrabold text-rose-600 tabular-nums dark:text-rose-400">
            {formatTRY(receivables)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Borçlu Müşteri
          </p>
          <p className="mt-1 text-xl font-extrabold tabular-nums">
            {balances.length}
            <span className="text-sm font-semibold text-slate-400"> / {customers.length}</span>
          </p>
        </Card>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Müşteri veya açıklama ara…"
            className="pr-10 pl-10"
            aria-label="Tahsilat ara"
          />
          {query && (
            <button
              type="button"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              onClick={() => setQuery("")}
              aria-label="Aramayı temizle"
            >
              <X size={16} />
            </button>
          )}
        </div>
        <Segmented<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "Tümü", count: counts.all },
            { value: "nakit", label: "Nakit", count: counts.nakit },
            { value: "kart", label: "Kart", count: counts.kart },
            { value: "havale", label: "Havale", count: counts.havale },
            { value: "diger", label: "Diğer", count: counts.diger },
          ]}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* Payments */}
        <Card className="animate-fade-up overflow-hidden lg:col-span-3">
          <div className="flex items-center justify-between px-5 pt-5 pb-3">
            <h2 className="section-title">Tahsilat Hareketleri</h2>
            <Badge tone="slate">{list.length} kayıt</Badge>
          </div>
          {payments.length === 0 ? (
            <EmptyState
              icon={<Wallet size={24} />}
              title="Henüz tahsilat yok"
              text="Müşteriden aldığınız ödemeleri kaydedin; cari bakiyeler otomatik güncellensin."
              action={
                <Button size="sm" onClick={() => setModalOpen(true)}>
                  <Plus size={15} /> İlk Tahsilatı Ekle
                </Button>
              }
            />
          ) : list.length === 0 ? (
            <EmptyState
              icon={<Search size={24} />}
              title="Kayıt bulunamadı"
              text="Arama veya ödeme yöntemi filtresini değiştirmeyi deneyin."
            />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {list.map((p) => {
                const c = customerMap.get(p.customerId);
                const Icon = METHOD_ICON[p.method] ?? Wallet;
                return (
                  <li key={p.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <Icon size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => c && navigate(`/customers/${c.id}`)}
                        className="block max-w-full truncate text-sm font-semibold hover:text-brand-600 dark:hover:text-brand-400"
                      >
                        {c?.name ?? "Silinmiş müşteri"}
                      </button>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {formatDateTR(p.date)} · {METHOD_LABEL.get(p.method) ?? p.method}
                        {p.serviceId ? " · Bakıma bağlı" : ""}
                        {p.note ? ` · ${p.note}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                        +{formatTRY(p.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id, p.amount)}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                        aria-label="Tahsilatı sil"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Debtors */}
        <Card className="animate-fade-up overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between px-5 pt-5 pb-3">
            <h2 className="section-title">Cari Alacaklar</h2>
            <span className="text-xs font-bold text-rose-600 tabular-nums dark:text-rose-400">
              {formatTRY(receivables)}
            </span>
          </div>
          {balances.length === 0 ? (
            <p className="mx-5 mb-5 rounded-xl bg-emerald-50 px-3.5 py-3 text-sm font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
              {customers.length === 0
                ? "Henüz müşteri yok."
                : "Bekleyen alacak yok, tüm hesaplar kapalı."}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {balances.slice(0, 12).map(({ customer, balance }) => (
                <li key={customer.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/customers/${customer.id}`)}
                    className="flex w-full items-center justify-between gap-2 px-5 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">
                        {customer.name}
                      </span>
                      <span className="block text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                        {customer.phone}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-bold text-rose-600 tabular-nums dark:text-rose-400">
                      {formatTRY(balance)}
                    </span>
                  </button>
                </li>
              ))}
              {balances.length > 12 && (
                <li className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
                  … ve {balances.length - 12} müşteri daha
                </li>
              )}
            </ul>
          )}
        </Card>
      </div>

      <PaymentModal open={modalOpen} onClose={() => setModalOpen(false)} />
      <p className="text-center text-[11px] text-slate-400">Bugün: {formatDateTR(todayISO())}</p>
    </div>
  );
}
