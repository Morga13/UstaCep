import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  MessageCircle,
  Navigation,
  Pencil,
  Phone,
  Plus,
  Receipt,
  StickyNote,
  Trash2,
  Wallet,
  Wrench,
} from "lucide-react";
import { db } from "../db/db";
import { deleteCustomer, deletePayment, deleteService } from "../db/repo";
import { navigate } from "../router";
import {
  customerBalance,
  serviceTotals,
  statusLabel,
  type ServiceStatus,
} from "../utils/calc";
import {
  formatDateTR,
  formatPhone,
  formatTRY,
  initials,
  mapsLink,
  whatsappLink,
} from "../utils/format";
import { PAYMENT_METHODS } from "../types";
import { CustomerFormModal } from "../components/CustomerFormModal";
import { PaymentModal } from "../components/PaymentModal";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  useConfirm,
  useToast,
} from "../components/ui";

const STATUS_TONE: Record<ServiceStatus, "green" | "amber" | "rose"> = {
  paid: "green",
  partial: "amber",
  open: "rose",
};

type TimelineItem =
  | {
      kind: "service";
      id: string;
      date: string;
      createdAt: number;
      serviceId: string;
    }
  | {
      kind: "payment";
      id: string;
      date: string;
      createdAt: number;
      paymentId: string;
    };

export function CustomerDetail({ id }: { id: string }) {
  const { toast } = useToast();
  const confirm = useConfirm();

  const customer = useLiveQuery(async () => (await db.customers.get(id)) ?? null, [id]);
  const services = useLiveQuery(
    () => db.services.where("customerId").equals(id).toArray(),
    [id],
  ) ?? [];
  const payments = useLiveQuery(
    () => db.payments.where("customerId").equals(id).toArray(),
    [id],
  ) ?? [];

  const [editOpen, setEditOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentPrefill, setPaymentPrefill] = useState<{ serviceId?: string }>({});

  if (customer === undefined) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="card h-48 animate-pulse" />
        <div className="card h-64 animate-pulse" />
      </div>
    );
  }

  if (customer === null) {
    return (
      <Card>
        <EmptyState
          icon={<Receipt size={24} />}
          title="Müşteri bulunamadı"
          text="Bu müşteri silinmiş veya bağlantı hatalı olabilir."
          action={
            <Button onClick={() => navigate("/customers")}>
              <ArrowLeft size={16} /> Müşterilere Dön
            </Button>
          }
        />
      </Card>
    );
  }

  const balance = customerBalance(customer.id, services, payments);
  const charged = services.reduce((s, x) => s + serviceTotals(x, payments).total, 0);
  const paid = payments.reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const fullAddress = [customer.address, customer.district, customer.city]
    .filter(Boolean)
    .join(", ");
  const serviceMap = new Map(services.map((s) => [s.id, s]));
  const methodLabel = new Map(PAYMENT_METHODS.map((m) => [m.value, m.label]));

  const timeline: TimelineItem[] = [
    ...services.map((s) => ({
      kind: "service" as const,
      id: `s-${s.id}`,
      date: s.date,
      createdAt: s.createdAt,
      serviceId: s.id,
    })),
    ...payments.map((p) => ({
      kind: "payment" as const,
      id: `p-${p.id}`,
      date: p.date,
      createdAt: p.createdAt,
      paymentId: p.id,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

  function openPayment(serviceId?: string) {
    setPaymentPrefill({ serviceId });
    setPaymentOpen(true);
  }

  async function handleDeleteCustomer() {
    const ok = await confirm({
      title: "Müşteri silinsin mi?",
      message: `${customer!.name} ve bu müşteriye ait ${services.length} bakım kaydı ile ${payments.length} tahsilat kalıcı olarak silinecek. Parça stokları geri yüklenmez. Bu işlem geri alınamaz.`,
      confirmLabel: "Müşteriyi Sil",
      danger: true,
    });
    if (!ok) return;
    await deleteCustomer(customer!.id);
    toast("Müşteri ve ilgili kayıtlar silindi.");
    navigate("/customers");
  }

  async function handleDeleteService(serviceId: string) {
    const svc = serviceMap.get(serviceId);
    const ok = await confirm({
      title: "Bakım kaydı silinsin mi?",
      message: `"${svc?.title ?? "Bakım"}" kaydı silinecek. Bu bakımda kullanılan parçalar stoka geri eklenecek; varsa bağlı tahsilatlar silinmez, müşteri bakiyesine genel ödeme olarak yansır.`,
      confirmLabel: "Kaydı Sil",
      danger: true,
    });
    if (!ok) return;
    await deleteService(serviceId);
    toast("Bakım kaydı silindi, parçalar stoka eklendi.");
  }

  async function handleDeletePayment(paymentId: string) {
    const ok = await confirm({
      title: "Tahsilat silinsin mi?",
      message: "Bu tahsilat kaydı silinecek ve müşterinin cari bakiyesi yeniden hesaplanacak.",
      confirmLabel: "Tahsilatı Sil",
      danger: true,
    });
    if (!ok) return;
    await deletePayment(paymentId);
    toast("Tahsilat silindi.");
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => navigate("/customers")}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft size={17} /> Müşteriler
      </button>

      {/* Profile card */}
      <Card className="animate-fade-up overflow-hidden">
        <div className="h-20 bg-gradient-to-r from-brand-600 via-brand-500 to-sky-500" />
        <div className="relative px-5 pb-5">
          <div className="-mt-9 flex items-end justify-between gap-3">
            <span className="flex h-[72px] w-[72px] items-center justify-center rounded-2xl border-4 border-white bg-brand-100 text-xl font-extrabold text-brand-700 shadow-sm dark:border-slate-900 dark:bg-brand-500/25 dark:text-brand-200">
              {initials(customer.name)}
            </span>
            <div className="flex gap-1.5 pb-1">
              <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil size={14} /> Düzenle
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                onClick={handleDeleteCustomer}
                aria-label="Müşteriyi sil"
              >
                <Trash2 size={15} />
              </Button>
            </div>
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">{customer.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Phone size={14} /> {formatPhone(customer.phone)}
            </span>
            {customer.phone2 && (
              <span className="tabular-nums">{formatPhone(customer.phone2)}</span>
            )}
            {fullAddress && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={14} /> {fullAddress}
              </span>
            )}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={`tel:+90${customer.phone}`} className="btn btn-soft btn-sm">
              <Phone size={14} /> Ara
            </a>
            <a
              href={whatsappLink(customer.phone)}
              target="_blank"
              rel="noreferrer"
              className="btn btn-soft btn-sm !bg-emerald-50 !text-emerald-700 dark:!bg-emerald-500/15 dark:!text-emerald-300"
            >
              <MessageCircle size={14} /> WhatsApp
            </a>
            {fullAddress && (
              <>
                <a
                  href={mapsLink(fullAddress)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm"
                >
                  <MapPin size={14} /> Haritada Aç
                </a>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(fullAddress)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-outline btn-sm"
                >
                  <Navigation size={14} /> Yol Tarifi
                </a>
              </>
            )}
          </div>
          {customer.note && (
            <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 px-3.5 py-3 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              <StickyNote size={15} className="mt-0.5 shrink-0 text-slate-400" />
              <span className="leading-relaxed">{customer.note}</span>
            </div>
          )}
        </div>
      </Card>

      {/* Balance summary */}
      <div className="animate-fade-up grid grid-cols-3 gap-3">
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Toplam Bakım</p>
          <p className="mt-1 text-lg font-extrabold tabular-nums">{formatTRY(charged)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Tahsil Edilen</p>
          <p className="mt-1 text-lg font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400">
            {formatTRY(paid)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Cari Bakiye</p>
          <p
            className={
              balance > 0
                ? "mt-1 text-lg font-extrabold text-rose-600 tabular-nums dark:text-rose-400"
                : "mt-1 text-lg font-extrabold text-emerald-600 tabular-nums dark:text-emerald-400"
            }
          >
            {formatTRY(Math.abs(balance))}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
            {balance > 0 ? "Müşteri borçlu" : balance < 0 ? "Fazla ödeme / avans" : "Hesap kapalı"}
          </p>
        </Card>
      </div>

      <div className="animate-fade-up flex flex-wrap gap-2">
        <Button onClick={() => openPayment()} className="flex-1 sm:flex-none">
          <Wallet size={16} /> Tahsilat Al
        </Button>
        <Button
          variant="outline"
          onClick={() => navigate(`/services?new=1&customer=${customer.id}`)}
          className="flex-1 sm:flex-none"
        >
          <Plus size={16} /> Yeni Bakım Ekle
        </Button>
      </div>

      {/* Timeline */}
      <Card className="animate-fade-up p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="section-title">Hareket Geçmişi</h2>
          <Badge tone="slate">{timeline.length} hareket</Badge>
        </div>

        {timeline.length === 0 ? (
          <EmptyState
            icon={<Calendar size={24} />}
            title="Henüz hareket yok"
            text="Bu müşteri için ilk bakım kaydını ekleyin."
            action={
              <Button
                size="sm"
                onClick={() => navigate(`/services?new=1&customer=${customer.id}`)}
              >
                <Plus size={15} /> Yeni Bakım
              </Button>
            }
          />
        ) : (
          <ol className="relative space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[19px] before:w-px before:bg-slate-200 dark:before:bg-slate-800">
            {timeline.map((item) => {
              if (item.kind === "payment") {
                const p = payments.find((x) => x.id === item.paymentId);
                if (!p) return null;
                return (
                  <li key={item.id} className="relative flex gap-3.5">
                    <span className="z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-4 border-white bg-emerald-100 text-emerald-600 dark:border-slate-900 dark:bg-emerald-500/20 dark:text-emerald-300">
                      <Wallet size={15} />
                    </span>
                    <div className="min-w-0 flex-1 rounded-2xl bg-emerald-50/70 px-4 py-3 dark:bg-emerald-500/10">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                            Tahsilat · {formatTRY(p.amount)}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {formatDateTR(p.date)} · {methodLabel.get(p.method) ?? p.method}
                            {p.serviceId ? " · Bakıma bağlı" : " · Genel ödeme"}
                          </p>
                          {p.note && (
                            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{p.note}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeletePayment(p.id)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                          aria-label="Tahsilatı sil"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              }

              const s = serviceMap.get(item.serviceId);
              if (!s) return null;
              const t = serviceTotals(s, payments);
              return (
                <li key={item.id} className="relative flex gap-3.5">
                  <span className="z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-4 border-white bg-brand-100 text-brand-600 dark:border-slate-900 dark:bg-brand-500/20 dark:text-brand-300">
                    <Wrench size={15} />
                  </span>
                  <div className="min-w-0 flex-1 rounded-2xl border border-slate-100 px-4 py-3 dark:border-slate-800">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold">{s.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {formatDateTR(s.date)}
                          {s.device ? ` · ${s.device}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Badge tone={STATUS_TONE[t.status]}>{statusLabel(t.status)}</Badge>
                      </div>
                    </div>

                    {s.parts.length > 0 && (
                      <ul className="mt-2.5 space-y-1 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60">
                        {s.parts.map((p, i) => (
                          <li key={i} className="flex justify-between gap-2">
                            <span className="truncate text-slate-600 dark:text-slate-300">
                              {p.qty} × {p.name}
                            </span>
                            <span className="shrink-0 font-semibold tabular-nums">
                              {formatTRY(p.qty * p.unitPrice)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                      <span className="muted">
                        İşçilik: <b className="text-slate-700 dark:text-slate-200">{formatTRY(s.laborCost)}</b>
                      </span>
                      {s.discount > 0 && (
                        <span className="muted">
                          İndirim: <b className="text-emerald-600 dark:text-emerald-400">-{formatTRY(s.discount)}</b>
                        </span>
                      )}
                      <span className="muted">
                        Toplam: <b className="text-slate-900 dark:text-white">{formatTRY(t.total)}</b>
                      </span>
                      {t.remaining > 0 && (
                        <span className="font-semibold text-rose-600 dark:text-rose-400">
                          Kalan: {formatTRY(t.remaining)}
                        </span>
                      )}
                    </div>
                    {s.note && (
                      <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {s.note}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {t.remaining > 0 && (
                        <Button size="sm" variant="soft" onClick={() => openPayment(s.id)}>
                          <Wallet size={13} /> Tahsilat Al
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/services?edit=${s.id}`)}
                      >
                        <Pencil size={13} /> Düzenle
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                        onClick={() => handleDeleteService(s.id)}
                      >
                        <Trash2 size={13} /> Sil
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Card>

      <CustomerFormModal open={editOpen} onClose={() => setEditOpen(false)} customer={customer} />
      <PaymentModal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        prefill={{ customerId: customer.id, serviceId: paymentPrefill.serviceId }}
      />
    </div>
  );
}
