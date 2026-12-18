import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  AlertTriangle,
  Boxes,
  Minus,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { db } from "../db/db";
import { adjustStock, deletePart, savePart } from "../db/repo";
import { navigate, type Route } from "../router";
import type { Part } from "../types";
import { formatTRY, round2 } from "../utils/format";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  useConfirm,
  useToast,
} from "../components/ui";

const UNITS = ["Adet", "Kg", "Metre", "Litre", "Takım", "Kutu"];

export function Parts({ route }: { route: Route }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const parts = useLiveQuery(() => db.parts.toArray(), []) ?? [];

  const [query, setQuery] = useState(route.query.get("q") ?? "");
  const [onlyLow, setOnlyLow] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editPart, setEditPart] = useState<Part | null>(null);

  const qParam = route.query.get("q");
  const newParam = route.query.get("new");
  useEffect(() => {
    if (qParam !== null) setQuery(qParam);
  }, [qParam]);
  useEffect(() => {
    if (newParam === "1") {
      setEditPart(null);
      setFormOpen(true);
      navigate("/parts");
    }
  }, [newParam]);

  const lowCount = parts.filter((p) => p.stock <= p.minStock).length;
  const stockValue = round2(
    parts.reduce((sum, p) => sum + (Number(p.stock) || 0) * (Number(p.cost) || 0), 0),
  );

  const term = query.trim().toLocaleLowerCase("tr-TR");
  const list = useMemo(
    () =>
      parts
        .filter((p) => (onlyLow ? p.stock <= p.minStock : true))
        .filter((p) => {
          if (!term) return true;
          return `${p.name} ${p.code ?? ""} ${p.category ?? ""}`
            .toLocaleLowerCase("tr-TR")
            .includes(term);
        })
        .sort((a, b) => a.name.localeCompare(b.name, "tr")),
    [parts, onlyLow, term],
  );

  async function changeStock(part: Part, delta: number) {
    await adjustStock(part.id, delta);
  }

  async function handleDelete(part: Part) {
    const ok = await confirm({
      title: "Parça silinsin mi?",
      message: `"${part.name}" katalogdan silinecek. Daha önce bu parçayla oluşturulmuş bakım kayıtlarındaki ad ve fiyat korunur.`,
      confirmLabel: "Parçayı Sil",
      danger: true,
    });
    if (!ok) return;
    await deletePart(part.id);
    toast("Parça silindi.");
  }

  return (
    <div className="space-y-4">
      <div className="animate-fade-up flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Parçalar & Stok</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {parts.length} parça · Stok değeri {formatTRY(stockValue)}
          </p>
        </div>
        <Button
          onClick={() => {
            setEditPart(null);
            setFormOpen(true);
          }}
        >
          <Plus size={16} /> Yeni Parça
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Parça adı, kod veya kategori ara…"
            className="pr-10 pl-10"
            aria-label="Parça ara"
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
        <button
          type="button"
          onClick={() => setOnlyLow((v) => !v)}
          className={
            onlyLow
              ? "inline-flex items-center justify-center gap-2 rounded-xl border-2 border-amber-400 bg-amber-50 px-3.5 py-2.5 text-sm font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
              : "btn btn-outline"
          }
        >
          <AlertTriangle size={15} /> Kritik Stok ({lowCount})
        </button>
      </div>

      {parts.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Boxes size={24} />}
            title="Parça kataloğu boş"
            text="Kullandığınız parçaları ekleyin; bakım kayıtlarında stoktan otomatik düşülsün."
            action={
              <Button
                onClick={() => {
                  setEditPart(null);
                  setFormOpen(true);
                }}
              >
                <Plus size={16} /> İlk Parçayı Ekle
              </Button>
            }
          />
        </Card>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Search size={24} />}
            title="Parça bulunamadı"
            text={onlyLow ? "Kritik seviyede parça yok." : "Arama kriterlerinizi değiştirin."}
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((p) => {
            const critical = p.stock <= p.minStock;
            const out = p.stock <= 0;
            const margin = p.price > 0 ? Math.round(((p.price - p.cost) / p.price) * 100) : null;
            return (
              <Card key={p.id} className="animate-fade-up p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-bold tracking-tight">{p.name}</h3>
                      {out ? (
                        <Badge tone="rose">Tükendi</Badge>
                      ) : critical ? (
                        <Badge tone="amber">Kritik</Badge>
                      ) : (
                        <Badge tone="green">Yeterli</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {p.code ? `${p.code} · ` : ""}
                      {p.category ? `${p.category} · ` : ""}
                      {p.unit}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <button
                      type="button"
                      className="icon-btn h-8 w-8"
                      onClick={() => {
                        setEditPart(p);
                        setFormOpen(true);
                      }}
                      aria-label="Parçayı düzenle"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn h-8 w-8 hover:!bg-rose-50 hover:!text-rose-600 dark:hover:!bg-rose-500/10"
                      onClick={() => handleDelete(p)}
                      aria-label="Parçayı sil"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="mt-3.5 flex items-end justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => changeStock(p, -1)}
                      disabled={p.stock <= 0}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      aria-label="Stok azalt"
                    >
                      <Minus size={15} />
                    </button>
                    <div className="min-w-[76px] text-center">
                      <p
                        className={
                          out
                            ? "text-lg font-extrabold text-rose-600 tabular-nums dark:text-rose-400"
                            : critical
                              ? "text-lg font-extrabold text-amber-600 tabular-nums dark:text-amber-400"
                              : "text-lg font-extrabold tabular-nums"
                        }
                      >
                        {p.stock}
                      </p>
                      <p className="text-[10px] font-medium text-slate-400">
                        min {p.minStock} {p.unit.toLocaleLowerCase("tr-TR")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => changeStock(p, 1)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      aria-label="Stok artır"
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-extrabold tabular-nums">{formatTRY(p.price)}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Alış {formatTRY(p.cost)}
                      {margin !== null ? ` · %${margin} kâr` : ""}
                    </p>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <PartFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditPart(null);
        }}
        part={editPart}
      />
    </div>
  );
}

function PartFormModal({
  open,
  onClose,
  part,
}: {
  open: boolean;
  onClose: () => void;
  part: Part | null;
}) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] = useState("");
  const [unit, setUnit] = useState("Adet");
  const [price, setPrice] = useState("");
  const [cost, setCost] = useState("");
  const [stock, setStock] = useState("0");
  const [minStock, setMinStock] = useState("2");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setName(part?.name ?? "");
    setCode(part?.code ?? "");
    setCategory(part?.category ?? "");
    setUnit(part?.unit ?? "Adet");
    setPrice(part ? String(part.price) : "");
    setCost(part ? String(part.cost) : "");
    setStock(part ? String(part.stock) : "0");
    setMinStock(part ? String(part.minStock) : "2");
  }, [open, part]);

  async function submit() {
    if (!name.trim()) {
      setError("Parça adı zorunlu.");
      return;
    }
    const priceNum = Number(price.replace(",", "."));
    const costNum = Number(cost.replace(",", "."));
    const stockNum = Number(stock.replace(",", "."));
    const minNum = Number(minStock.replace(",", "."));
    if (!Number.isFinite(priceNum) || priceNum < 0) return setError("Satış fiyatı geçersiz.");
    if (!Number.isFinite(costNum) || costNum < 0) return setError("Alış fiyatı geçersiz.");
    if (!Number.isFinite(stockNum) || stockNum < 0) return setError("Stok geçersiz.");
    if (!Number.isFinite(minNum) || minNum < 0) return setError("Kritik stok geçersiz.");
    try {
      await savePart({
        id: part?.id,
        name: name.trim(),
        code: code.trim() || undefined,
        category: category.trim() || undefined,
        unit: unit.trim() || "Adet",
        price: priceNum,
        cost: costNum,
        stock: stockNum,
        minStock: minNum,
      });
      toast(part ? "Parça güncellendi." : "Parça eklendi.");
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kayıt başarısız.");
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={part ? "Parçayı Düzenle" : "Yeni Parça"}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Vazgeç
          </Button>
          <Button onClick={submit}>
            <Package size={16} /> {part ? "Güncelle" : "Kaydet"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Parça Adı">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Örn. Membran 75 GPD"
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Parça Kodu (opsiyonel)">
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="MBR-75" />
          </Field>
          <Field label="Kategori (opsiyonel)">
            <Input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Filtre"
              list="part-categories"
            />
          </Field>
        </div>
        <datalist id="part-categories">
          <option value="Filtre Seti" />
          <option value="Membran" />
          <option value="Filtre" />
          <option value="Pompa" />
          <option value="Tank" />
          <option value="Vana" />
          <option value="Cihaz" />
          <option value="Diğer" />
        </datalist>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Satış Fiyatı (₺)">
            <Input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </Field>
          <Field label="Alış Fiyatı (₺)">
            <Input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
            />
          </Field>
          <Field label="Birim">
            <Select value={unit} onChange={(e) => setUnit(e.target.value)}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Stok Miktarı">
            <Input
              type="number"
              min="0"
              step="1"
              inputMode="decimal"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
            />
          </Field>
          <Field label="Kritik Stok Uyarı Seviyesi" hint="Stok bu değere düşünce uyarı verilir.">
            <Input
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
            />
          </Field>
        </div>
        {error && (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
