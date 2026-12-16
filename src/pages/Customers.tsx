import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ChevronRight,
  Contact,
  FileSpreadsheet,
  Plus,
  Search,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { db } from "../db/db";
import { importCustomers } from "../db/repo";
import { navigate, type Route } from "../router";
import {
  formatPhone,
  formatTRY,
  initials,
  normalizePhone,
} from "../utils/format";
import { parseVCards } from "../utils/vcard";
import { readCustomersFromSpreadsheet } from "../utils/excel";
import { CustomerFormModal } from "../components/CustomerFormModal";
import { customerBalance } from "../utils/calc";
import {
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  useToast,
} from "../components/ui";

interface ImportRow {
  name: string;
  phone: string;
  address?: string;
  note?: string;
}

export function Customers({ route }: { route: Route }) {
  const { toast } = useToast();
  const customers = useLiveQuery(() => db.customers.toArray(), []) ?? [];
  const services = useLiveQuery(() => db.services.toArray(), []) ?? [];
  const payments = useLiveQuery(() => db.payments.toArray(), []) ?? [];

  const [query, setQuery] = useState(route.query.get("q") ?? "");
  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState<ImportRow[]>([]);
  const [importSource, setImportSource] = useState("");
  const [importOpenModal, setImportOpenModal] = useState(false);
  const vcfRef = useRef<HTMLInputElement>(null);
  const xlsRef = useRef<HTMLInputElement>(null);

  const newParam = route.query.get("new");
  useEffect(() => {
    if (newParam === "1") {
      setFormOpen(true);
      navigate("/customers");
    }
  }, [newParam]);

  useEffect(() => {
    const q = route.query.get("q");
    if (q !== null) setQuery(q);
  }, [route.query]);

  const term = query.trim().toLocaleLowerCase("tr-TR");
  const digits = normalizePhone(query);

  const list = customers
    .filter((c) => {
      if (!term) return true;
      const hay = `${c.name} ${c.phone} ${c.phone2 ?? ""} ${c.district ?? ""} ${c.city ?? ""} ${c.address ?? ""}`.toLocaleLowerCase("tr-TR");
      return hay.includes(term) || (digits.length >= 3 && c.phone.includes(digits));
    })
    .sort((a, b) => a.name.localeCompare(b.name, "tr"));

  async function handleVcf(file: File) {
    const text = await file.text();
    const rows = parseVCards(text).map((v) => ({
      name: v.name,
      phone: v.phone,
      address: v.address,
      note: v.note,
    }));
    openImportPreview(rows, "Rehber (vCard)");
  }

  async function handleXls(file: File) {
    try {
      const buffer = await file.arrayBuffer();
      const rows = await readCustomersFromSpreadsheet(buffer);
      openImportPreview(rows, "Excel / CSV");
    } catch {
      toast("Dosya okunamadı. Geçerli bir Excel veya CSV seçin.", "error");
    }
  }

  function openImportPreview(rows: ImportRow[], source: string) {
    if (rows.length === 0) {
      toast("Dosyada uygun müşteri kaydı bulunamadı.", "error");
      return;
    }
    setImportRows(rows);
    setImportSource(source);
    setImportOpenModal(true);
  }

  async function confirmImport() {
    try {
      const res = await importCustomers(importRows);
      toast(`${res.added} müşteri eklendi${res.skipped ? `, ${res.skipped} atlandı` : ""}.`);
      setImportOpenModal(false);
      setImportRows([]);
    } catch {
      toast("İçe aktarma sırasında hata oluştu.", "error");
    }
  }

  return (
    <div className="space-y-4">
      <div className="animate-fade-up flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Müşteriler</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {customers.length} kayıtlı müşteri
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="md" onClick={() => setImportOpen(true)}>
            <Upload size={16} /> İçe Aktar
          </Button>
          <Button onClick={() => setFormOpen(true)}>
            <UserPlus size={16} /> Yeni Müşteri
          </Button>
        </div>
      </div>

      <div className="relative">
        <Search
          size={18}
          className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
        />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="İsim, telefon, adres veya ilçe ara…"
          className="pr-10 pl-10"
          aria-label="Müşteri ara"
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

      {customers.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users size={24} />}
            title="Henüz müşteri yok"
            text="İlk müşterinizi ekleyin veya rehberinizdeki kişileri .vcf / Excel dosyasından içe aktarın."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => setFormOpen(true)}>
                  <Plus size={16} /> İlk Müşteriyi Ekle
                </Button>
                <Button variant="outline" onClick={() => setImportOpen(true)}>
                  <Upload size={16} /> Rehberden Al
                </Button>
              </div>
            }
          />
        </Card>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Search size={24} />}
            title="Müşteri bulunamadı"
            text={`"${query}" aramasıyla eşleşen kayıt yok.`}
          />
        </Card>
      ) : (
        <Card className="animate-fade-up overflow-hidden">
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {list.map((c) => {
              const bal = customerBalance(c.id, services, payments);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/customers/${c.id}`)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50 sm:px-5 dark:hover:bg-slate-800/50"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-100 to-sky-100 text-sm font-bold text-brand-700 dark:from-brand-500/25 dark:to-sky-500/20 dark:text-brand-300">
                      {initials(c.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{c.name}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <span className="tabular-nums">{formatPhone(c.phone)}</span>
                        {(c.district || c.city) && (
                          <span>
                            · {[c.district, c.city].filter(Boolean).join(", ")}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      {bal > 0 ? (
                        <>
                          <span className="block text-sm font-bold text-rose-600 tabular-nums dark:text-rose-400">
                            {formatTRY(bal)}
                          </span>
                          <span className="block text-[10px] font-semibold tracking-wide text-rose-500/80 uppercase dark:text-rose-400/80">
                            Borçlu
                          </span>
                        </>
                      ) : bal < 0 ? (
                        <>
                          <span className="block text-sm font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                            {formatTRY(Math.abs(bal))}
                          </span>
                          <span className="block text-[10px] font-semibold tracking-wide text-emerald-600/80 uppercase dark:text-emerald-400/80">
                            Alacaklı
                          </span>
                        </>
                      ) : (
                        <span className="chip chip-green">Kapalı</span>
                      )}
                    </span>
                    <ChevronRight size={18} className="hidden shrink-0 text-slate-300 sm:block dark:text-slate-600" />
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <CustomerFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditTarget(null);
        }}
        customer={editTarget}
      />

      {/* Import sources modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Müşteri İçe Aktar"
        description="Rehberinizdeki veya Excel listenizdeki kişileri saniyeler içinde ekleyin."
        size="sm"
      >
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              setImportOpen(false);
              vcfRef.current?.click();
            }}
            className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 p-4 text-left transition hover:border-brand-400 hover:bg-brand-50/50 dark:border-slate-700 dark:hover:border-brand-500 dark:hover:bg-brand-500/10"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
              <Contact size={21} />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-bold">Rehber Dosyası (.vcf)</span>
              <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                Telefon rehberinden dışa aktardığınız kişiler
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setImportOpen(false);
              xlsRef.current?.click();
            }}
            className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 p-4 text-left transition hover:border-brand-400 hover:bg-brand-50/50 dark:border-slate-700 dark:hover:border-brand-500 dark:hover:bg-brand-500/10"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
              <FileSpreadsheet size={21} />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-bold">Excel / CSV Dosyası</span>
              <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                "Ad Soyad" ve "Telefon" sütunlu tablo
              </span>
            </span>
          </button>
          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Aynı telefon numarasına sahip kayıtlar otomatik atlanır. Yalnızca ad ve
            telefon içeren kişiler eklenir.
          </p>
        </div>
      </Modal>

      <Modal
        open={importOpenModal}
        onClose={() => setImportOpenModal(false)}
        title="İçe Aktarmayı Onayla"
        description={`${importSource} · ${importRows.length} kişi bulundu`}
        footer={
          <>
            <Button variant="outline" onClick={() => setImportOpenModal(false)}>
              Vazgeç
            </Button>
            <Button onClick={confirmImport}>
              <Upload size={16} /> {importRows.length} Kişiyi Ekle
            </Button>
          </>
        }
      >
        <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
          {importRows.slice(0, 50).map((r, i) => (
            <div key={`${r.phone}-${i}`} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="truncate text-sm font-medium">{r.name || "(İsimsiz)"}</span>
              <span className="shrink-0 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {formatPhone(r.phone)}
              </span>
            </div>
          ))}
          {importRows.length > 50 && (
            <p className="px-3.5 py-2 text-xs text-slate-500">
              … ve {importRows.length - 50} kişi daha
            </p>
          )}
        </div>
      </Modal>

      <input
        ref={vcfRef}
        type="file"
        accept=".vcf,text/vcard,text/x-vcard"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleVcf(f);
          e.target.value = "";
        }}
      />
      <input
        ref={xlsRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleXls(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
