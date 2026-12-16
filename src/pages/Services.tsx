import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Calendar,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import { db } from "../db/db";
import { deleteService } from "../db/repo";
import { navigate, type Route } from "../router";
import {
  serviceTotals,
  statusLabel,
  type ServiceStatus,
} from "../utils/calc";
import {
  formatDateTR,
  formatTRY,
  normalizePhone,
} from "../utils/format";
import { ServiceFormModal } from "../components/ServiceFormModal";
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

const STATUS_TONE: Record<ServiceStatus, "green" | "amber" | "rose"> = {
  paid: "green",
  partial: "amber",
  open: "rose",
};

type Filter = "all" | ServiceStatus;

export function Services({ route }: { route: Route }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const services = useLiveQuery(() => db.services.toArray(), []) ?? [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) ?? [];
  const payments = useLiveQuery(() => db.payments.toArray(), []) ?? [];

  const [query, setQuery] = useState(route.query.get("q") ?? "");
  const [filter, setFilter] = useState<Filter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editServiceId, setEditServiceId] = useState<string | null>(null);
  const [prefillCustomerId, setPrefillCustomerId] = useState<string | undefined>();
  const [paymentTarget, setPaymentTarget] = useState<{
    customerId: string;
    serviceId: string;
  } | null>(null);

  const newParam = route.query.get("new");
  const editParam = route.query.get("edit");
  const qParam = route.query.get("q");

  useEffect(() => {
    if (qParam !== null) setQuery(qParam);
  }, [qParam]);

  useEffect(() => {
    if (newParam === "1") {
      setEditServiceId(null);
      setPrefillCustomerId(route.query.get("customer") ?? undefined);
      setFormOpen(true);
      navigate("/services");
    } else if (editParam) {
      setEditServiceId(editParam);
      setPrefillCustomerId(undefined);
      setFormOpen(true);
      navigate("/services");
    }
  }, [newParam, editParam, route.query]);

  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);

  const enriched = useMemo(
    () =>
      services.map((s) => ({
        service: s,
        totals: serviceTotals(s, payments),
        customer: customerMap.get(s.customerId),
      })),
    [services, payments, customerMap],
  );

  const counts = useMemo(() => {
    const c = { all: enriched.length, paid: 0, partial: 0, open: 0 };
    for (const e of enriched) c[e.totals.status]++;
    return c;
  }, [enriched]);

  const term = query.trim().toLocaleLowerCase("tr-TR");
  const termDigits = normalizePhone(query);
  const list = enriched
    .filter((e) => filter === "all" || e.totals.status === filter)
    .filter((e) => {
      if (!term) return true;
      const hay = `${e.service.title} ${e.service.device ?? ""} ${e.service.note ?? ""} ${e.customer?.name ?? ""}`.toLocaleLowerCase("tr-TR");
      return (
        hay.includes(term) ||
        (termDigits.length >= 3 && (e.customer?.phone ?? "").includes(termDigits))
      );
    })
    .sort((a, b) => b.service.date.localeCompare(a.service.date) || b.service.createdAt - a.service.createdAt);

  const editService = editServiceId
    ? services.find((s) => s.id === editServiceId) ?? null
    : null;

  async function handleDelete(serviceId: string, title: string) {
    const ok = await confirm({
      title: "Bakım kaydı silinsin mi?",
      message: `"${title}" kaydı silinecek. Kullanılan parçalar stoka geri eklenecek. Bu bakıma bağlı tahsilatlar silinmez, müşteri bakiyesine genel ödeme olarak yansır.`,
      confirmLabel: "Kaydı Sil",
      danger: true,
    });
    if (!ok) return;
    await deleteService(serviceId);
    toast("Bakım kaydı silindi, parçalar stoka eklendi.");
  }

  return (
    <div className="space-y-4">
      <div className="animate-fade-up flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Bakımlar</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {counts.all} bakım kaydı · {counts.open + counts.partial} açık hesap
          </p>
        </div>
        <Button
          onClick={() => {
            setEditServiceId(null);
            setPrefillCustomerId(undefined);
            setFormOpen(true);
          }}
        >
          <Plus size={16} /> Yeni Bakım
        </Button>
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
            placeholder="Başlık, müşteri, cihaz ara…"
            className="pr-10 pl-10"
            aria-label="Bakım ara"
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
            { value: "open", label: "Açık", count: counts.open },
            { value: "partial", label: "Kısmi", count: counts.partial },
            { value: "paid", label: "Ödendi", count: counts.paid },
          ]}
        />
      </div>

      {services.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Wrench size={24} />}
            title="Henüz bakım kaydı yok"
            text="Yaptığınız işlemi, kullanılan parçaları ve ücreti kaydedin. Stok otomatik düşer."
            action={
              <Button
                onClick={() => {
                  setEditServiceId(null);
                  setPrefillCustomerId(undefined);
                  setFormOpen(true);
                }}
              >
                <Plus size={16} /> İlk Bakımı Ekle
              </Button>
            }
          />
        </Card>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Search size={24} />}
            title="Kayıt bulunamadı"
            text="Arama veya durum filtresini değiştirmeyi deneyin."
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {list.map(({ service: s, totals: t, customer }) => (
            <Card key={s.id} className="animate-fade-up p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="text-[15px] font-bold tracking-tight">{s.title}</h3>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <button
                      type="button"
                      onClick={() => navigate(`/customers/${s.customerId}`)}
                      className="font-semibold text-brand-600 hover:underline dark:text-brand-400"
                    >
                      {customer?.name ?? "Silinmiş müşteri"}
                    </button>
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={12} /> {formatDateTR(s.date)}
                    </span>
                    {s.device && <span>· {s.device}</span>}
                  </p>
                </div>
                <Badge tone={STATUS_TONE[t.status]}>{statusLabel(t.status)}</Badge>
              </div>

              {s.parts.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {s.parts.map((p, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <Package size={11} /> {p.qty} × {p.name}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  <span className="muted">
                    Toplam{" "}
                    <b className="text-sm text-slate-900 tabular-nums dark:text-white">
                      {formatTRY(t.total)}
                    </b>
                  </span>
                  <span className="muted">
                    Ödenen{" "}
                    <b className="text-emerald-600 tabular-nums dark:text-emerald-400">
                      {formatTRY(t.paid)}
                    </b>
                  </span>
                  {t.remaining > 0 && (
                    <span className="muted">
                      Kalan{" "}
                      <b className="text-rose-600 tabular-nums dark:text-rose-400">
                        {formatTRY(t.remaining)}
                      </b>
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {t.remaining > 0 && (
                    <Button
                      size="sm"
                      variant="soft"
                      onClick={() =>
                        setPaymentTarget({ customerId: s.customerId, serviceId: s.id })
                      }
                    >
                      <Wallet size={14} /> Tahsilat Al
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditServiceId(s.id);
                      setPrefillCustomerId(undefined);
                      setFormOpen(true);
                    }}
                  >
                    <Pencil size={13} /> Düzenle
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                    onClick={() => handleDelete(s.id, s.title)}
                    aria-label="Bakımı sil"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
              {s.note && (
                <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                  {s.note}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      <ServiceFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditServiceId(null);
          setPrefillCustomerId(undefined);
        }}
        service={editService}
        prefillCustomerId={prefillCustomerId}
      />
      <PaymentModal
        open={!!paymentTarget}
        onClose={() => setPaymentTarget(null)}
        prefill={paymentTarget ?? undefined}
      />
    </div>
  );
}
