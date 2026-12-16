import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Building2,
  Database,
  Info,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
import { db } from "../db/db";
import {
  getSetting,
  loadDemoData,
  setSetting,
  wipeAll,
} from "../db/repo";
import { useTheme, type ThemeMode } from "../theme";
import { formatDateTimeTR, todayISO } from "../utils/format";
import {
  Button,
  Card,
  Field,
  Input,
  useConfirm,
  useToast,
} from "../components/ui";

const APP_VERSION = "1.0.0";

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Aydınlık", icon: Sun },
  { value: "dark", label: "Karanlık", icon: Moon },
  { value: "system", label: "Sistem", icon: Monitor },
];

export function Settings() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const { theme, setTheme } = useTheme();

  const customers = useLiveQuery(() => db.customers.toArray(), []) ?? [];
  const services = useLiveQuery(() => db.services.toArray(), []) ?? [];
  const payments = useLiveQuery(() => db.payments.toArray(), []) ?? [];
  const parts = useLiveQuery(() => db.parts.toArray(), []) ?? [];
  const reminders = useLiveQuery(() => db.reminders.toArray(), []) ?? [];
  const lastExportAt =
    useLiveQuery(async () => (await db.settings.get("lastBackupAt"))?.value, []) ?? "";

  const [businessName, setBusinessName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [bn, on, ph] = await Promise.all([
        getSetting("businessName", ""),
        getSetting("ownerName", ""),
        getSetting("ownerPhone", ""),
      ]);
      if (!active) return;
      setBusinessName(bn);
      setOwnerName(on);
      setPhone(ph);
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  async function saveProfile() {
    try {
      await Promise.all([
        setSetting("businessName", businessName.trim()),
        setSetting("ownerName", ownerName.trim()),
        setSetting("ownerPhone", phone.trim()),
      ]);
      toast("İşletme bilgileri kaydedildi.");
    } catch {
      toast("Bilgiler kaydedilemedi.", "error");
    }
  }

  async function handleDemo() {
    const ok = await confirm({
      title: "Örnek veriler yüklensin mi?",
      message:
        "Örnek müşteri, bakım, tahsilat, parça ve hatırlatıcı kayıtları eklenecek. Mevcut kayıtlarınız silinmez.",
      confirmLabel: "Örnek Verileri Yükle",
    });
    if (!ok) return;
    await loadDemoData();
    toast("Örnek veriler yüklendi.");
  }

  async function handleWipe() {
    const ok = await confirm({
      title: "Tüm veriler silinsin mi?",
      message: `Müşteri, bakım, tahsilat, parça ve hatırlatıcı kayıtlarının tamamı (${customers.length} müşteri, ${services.length} bakım, ${payments.length} tahsilat) kalıcı olarak silinecek. İşletme bilgileri ve tema korunur. Bu işlem geri alınamaz.`,
      confirmLabel: "Tümünü Sil",
      danger: true,
    });
    if (!ok) return;
    await wipeAll();
    toast("Tüm kayıtlar silindi.");
  }

  const totalRecords =
    customers.length + services.length + payments.length + parts.length + reminders.length;

  return (
    <div className="space-y-5">
      <div className="animate-fade-up">
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Ayarlar</h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          İşletme bilgileri, görünüm ve veri yönetimi
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Business profile */}
        <Card className="animate-fade-up p-5">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
              <Building2 size={18} />
            </span>
            <div>
              <h2 className="section-title">İşletme Bilgileri</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Panelde görünen isim ve iletişim
              </p>
            </div>
          </div>
          <div className="space-y-4">
            <Field label="İşletme / Usta Adı" hint="Boş bırakırsanız 'UstaCep' görünür.">
              <Input
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Örn. Yılmaz Tesisat & Klima"
                disabled={!loaded}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Yetkili Adı (opsiyonel)">
                <Input
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Ad Soyad"
                  disabled={!loaded}
                />
              </Field>
              <Field label="İşletme Telefonu (opsiyonel)">
                <Input
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0555 123 45 67"
                  disabled={!loaded}
                />
              </Field>
            </div>
            <Button onClick={saveProfile} disabled={!loaded}>
              <Save size={16} /> Bilgileri Kaydet
            </Button>
          </div>
        </Card>

        {/* Theme */}
        <Card className="animate-fade-up p-5">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
              <Palette size={18} />
            </span>
            <div>
              <h2 className="section-title">Görünüm</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Uygulama temasını seçin
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = theme === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTheme(opt.value)}
                  aria-pressed={active}
                  className={
                    active
                      ? "flex flex-col items-center gap-2 rounded-2xl border-2 border-brand-500 bg-brand-50 px-3 py-4 text-sm font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                      : "flex flex-col items-center gap-2 rounded-2xl border border-slate-200 px-3 py-4 text-sm font-semibold text-slate-600 transition hover:border-brand-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800/60"
                  }
                >
                  <Icon size={20} />
                  {opt.label}
                </button>
              );
            })}
          </div>
          <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-500" />
            <span>
              UstaCep çevrimdışı çalışır. Tüm verileriniz bu cihazın tarayıcı deposunda
              (IndexedDB) saklanır; hiçbir sunucuya gönderilmez. Cihaz değiştirmeden önce
              Raporlar bölümünden yedek alın.
            </span>
          </div>
        </Card>
      </div>

      {/* Data management */}
      <Card className="animate-fade-up p-5">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
            <Database size={18} />
          </span>
          <div>
            <h2 className="section-title">Veri Yönetimi</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {totalRecords} kayıt · {customers.length} müşteri · {services.length} bakım ·{" "}
              {payments.length} tahsilat · {parts.length} parça · {reminders.length} hatırlatıcı
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleDemo}>
            <Sparkles size={16} /> Örnek Veri Yükle
          </Button>
          <Button variant="danger" onClick={handleWipe} disabled={totalRecords === 0}>
            <Trash2 size={16} /> Tüm Verileri Sil
          </Button>
        </div>
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Son yedek: {lastExportAt ? formatDateTimeTR(Number(lastExportAt)) : "Henüz yedek alınmadı"}
        </p>
      </Card>

      {/* About */}
      <Card className="animate-fade-up p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
              <Info size={18} />
            </span>
            <div>
              <h2 className="section-title">UstaCep Hakkında</h2>
              <p className="mt-0.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Teknisyenler ve servis ustaları için müşteri, bakım, yedek parça, stok ve
                tahsilat yönetimi. Sürüm {APP_VERSION} · {todayISO()}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="chip chip-brand">
              <RotateCcw size={12} /> Çevrimdışı PWA
            </span>
            <span className="chip chip-green">
              <ShieldCheck size={12} /> Yerel veri
            </span>
            <span className="chip chip-slate">v{APP_VERSION}</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
