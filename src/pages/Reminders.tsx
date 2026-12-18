import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Bell,
  BellRing,
  CheckCircle2,
  Circle,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { db } from "../db/db";
import {
  deleteReminder,
  saveReminder,
  toggleReminder,
} from "../db/repo";
import { navigate, type Route } from "../router";
import type { Reminder } from "../types";
import { relativeDateLabel, todayISO } from "../utils/format";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Segmented,
  Select,
  Textarea,
  useConfirm,
  useToast,
} from "../components/ui";
import { cn } from "../components/ui";

type Tab = "open" | "done" | "all";

export function Reminders({ route }: { route: Route }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const reminders = useLiveQuery(() => db.reminders.toArray(), []) ?? [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) ?? [];

  const [tab, setTab] = useState<Tab>("open");
  const [formOpen, setFormOpen] = useState(false);
  const [editReminder, setEditReminder] = useState<Reminder | null>(null);

  const newParam = route.query.get("new");
  useEffect(() => {
    if (newParam === "1") {
      setEditReminder(null);
      setFormOpen(true);
      navigate("/reminders");
    }
  }, [newParam]);

  const nameOf = useMemo(
    () => new Map(customers.map((c) => [c.id, c.name])),
    [customers],
  );

  const counts = useMemo(() => {
    const open = reminders.filter((r) => !r.done).length;
    return { open, done: reminders.length - open, all: reminders.length };
  }, [reminders]);

  const today = todayISO();
  const list = reminders
    .filter((r) => (tab === "all" ? true : tab === "open" ? !r.done : !!r.done))
    .slice()
    .sort((a, b) =>
      tab === "done"
        ? b.dueDate.localeCompare(a.dueDate)
        : a.dueDate.localeCompare(b.dueDate),
    );

  async function handleToggle(r: Reminder) {
    await toggleReminder(r.id);
    if (!r.done) toast("Hatırlatıcı tamamlandı olarak işaretlendi.");
    else toast("Hatırlatıcı yeniden açıldı.", "info");
  }

  async function handleDelete(r: Reminder) {
    const ok = await confirm({
      title: "Hatırlatıcı silinsin mi?",
      message: `"${r.title}" hatırlatıcısı kalıcı olarak silinecek.`,
      confirmLabel: "Sil",
      danger: true,
    });
    if (!ok) return;
    await deleteReminder(r.id);
    toast("Hatırlatıcı silindi.");
  }

  return (
    <div className="space-y-4">
      <div className="animate-fade-up flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Hatırlatıcılar</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {counts.open} açık hatırlatıcı · {today}
          </p>
        </div>
        <Button
          onClick={() => {
            setEditReminder(null);
            setFormOpen(true);
          }}
        >
          <Plus size={16} /> Yeni Hatırlatıcı
        </Button>
      </div>

      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: "open", label: "Açık", count: counts.open },
          { value: "done", label: "Tamamlanan", count: counts.done },
          { value: "all", label: "Tümü", count: counts.all },
        ]}
      />

      {reminders.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Bell size={24} />}
            title="Henüz hatırlatıcı yok"
            text="Bakım zamanı, ödeme takibi veya arama hatırlatmaları ekleyin."
            action={
              <Button
                onClick={() => {
                  setEditReminder(null);
                  setFormOpen(true);
                }}
              >
                <Plus size={16} /> İlk Hatırlatıcıyı Ekle
              </Button>
            }
          />
        </Card>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CheckCircle2 size={24} />}
            title={tab === "open" ? "Açık hatırlatıcı yok" : "Bu listede kayıt yok"}
            text={
              tab === "open"
                ? "Tüm hatırlatıcılar tamamlandı."
                : "Sekmeyi değiştirerek diğer kayıtlara bakabilirsiniz."
            }
          />
        </Card>
      ) : (
        <div className="space-y-2.5">
          {list.map((r) => {
            const overdue = !r.done && r.dueDate < today;
            const isToday = !r.done && r.dueDate === today;
            const owner = r.customerId ? nameOf.get(r.customerId) : undefined;
            return (
              <Card
                key={r.id}
                className={cn(
                  "animate-fade-up flex items-start gap-3 p-4",
                  overdue && "border-rose-200 dark:border-rose-500/30",
                  !!r.done && "opacity-70",
                )}
              >
                <button
                  type="button"
                  onClick={() => handleToggle(r)}
                  className={cn(
                    "mt-0.5 shrink-0 rounded-full transition",
                    r.done
                      ? "text-emerald-500 hover:text-emerald-600"
                      : "text-slate-300 hover:text-brand-500 dark:text-slate-600",
                  )}
                  aria-label={r.done ? "Hatırlatıcıyı yeniden aç" : "Tamamlandı olarak işaretle"}
                  aria-pressed={!!r.done}
                >
                  {r.done ? <CheckCircle2 size={22} /> : <Circle size={22} />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p
                      className={cn(
                        "text-sm font-bold",
                        !!r.done && "line-through",
                      )}
                    >
                      {r.title}
                    </p>
                    {!r.done && overdue && <Badge tone="rose">Gecikti</Badge>}
                    {!r.done && isToday && <Badge tone="amber">Bugün</Badge>}
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <BellRing size={12} /> {relativeDateLabel(r.dueDate)} · {r.dueDate}
                    </span>
                    {owner && (
                      <button
                        type="button"
                        onClick={() => navigate(`/customers/${r.customerId}`)}
                        className="font-semibold text-brand-600 hover:underline dark:text-brand-400"
                      >
                        {owner}
                      </button>
                    )}
                  </p>
                  {r.note && (
                    <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                      {r.note}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <button
                    type="button"
                    className="icon-btn h-8 w-8"
                    onClick={() => {
                      setEditReminder(r);
                      setFormOpen(true);
                    }}
                    aria-label="Hatırlatıcıyı düzenle"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn h-8 w-8 hover:!bg-rose-50 hover:!text-rose-600 dark:hover:!bg-rose-500/10"
                    onClick={() => handleDelete(r)}
                    aria-label="Hatırlatıcıyı sil"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ReminderFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditReminder(null);
        }}
        reminder={editReminder}
      />
    </div>
  );
}

function ReminderFormModal({
  open,
  onClose,
  reminder,
}: {
  open: boolean;
  onClose: () => void;
  reminder: Reminder | null;
}) {
  const { toast } = useToast();
  const customers = useLiveQuery(() => db.customers.toArray(), []) ?? [];
  const sortedCustomers = useMemo(
    () => customers.slice().sort((a, b) => a.name.localeCompare(b.name, "tr")),
    [customers],
  );

  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState(todayISO());
  const [customerId, setCustomerId] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setTitle(reminder?.title ?? "");
    setDueDate(reminder?.dueDate ?? todayISO());
    setCustomerId(reminder?.customerId ?? "");
    setNote(reminder?.note ?? "");
  }, [open, reminder]);

  async function submit() {
    if (!title.trim()) {
      setError("Hatırlatıcı başlığı zorunlu.");
      return;
    }
    if (!dueDate) {
      setError("Tarih seçin.");
      return;
    }
    try {
      await saveReminder({
        id: reminder?.id,
        customerId: customerId || undefined,
        title: title.trim(),
        dueDate,
        note: note.trim() || undefined,
        done: reminder?.done ?? 0,
      });
      toast(reminder ? "Hatırlatıcı güncellendi." : "Hatırlatıcı eklendi.");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kayıt başarısız.");
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={reminder ? "Hatırlatıcıyı Düzenle" : "Yeni Hatırlatıcı"}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Vazgeç
          </Button>
          <Button onClick={submit}>
            <Bell size={16} /> {reminder ? "Güncelle" : "Kaydet"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Başlık">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Örn. Yıllık filtre değişimi hatırlatması"
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tarih">
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
          <Field label="Müşteri (opsiyonel)">
            <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Genel</option>
              {sortedCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Not (opsiyonel)">
          <Textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Detaylar…"
          />
        </Field>
        {error && (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
