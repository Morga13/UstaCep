import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  BarChart3,
  Bell,
  ChevronRight,
  LayoutDashboard,
  Menu,
  Moon,
  Package,
  Plus,
  Search,
  Settings,
  Sun,
  Users,
  Wallet,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { db } from "../db/db";
import { navigate, type Route } from "../router";
import { useTheme } from "../theme";
import type { Customer, Part, ServiceRecord } from "../types";
import { customerBalance } from "../utils/calc";
import { formatPhone, formatTRY, initials } from "../utils/format";
import { Logo } from "./Logo";
import { cn, EmptyState } from "./ui";

export interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  bottom?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { path: "/", label: "Panel", icon: LayoutDashboard, bottom: true },
  { path: "/customers", label: "Müşteriler", icon: Users, bottom: true },
  { path: "/services", label: "Bakımlar", icon: Wrench, bottom: true },
  { path: "/finance", label: "Kasa & Cari", icon: Wallet, bottom: true },
  { path: "/parts", label: "Parçalar & Stok", icon: Package },
  { path: "/reminders", label: "Hatırlatıcılar", icon: Bell },
  { path: "/reports", label: "Raporlar", icon: BarChart3 },
  { path: "/settings", label: "Ayarlar", icon: Settings },
  { path: "/more", label: "Diğer", icon: Menu, bottom: true },
];

function isActive(route: Route, path: string): boolean {
  if (path === "/") return route.path === "/";
  return route.path === path || route.path.startsWith(`${path}/`);
}

export function Layout({ route, children }: { route: Route; children: ReactNode }) {
  const { resolved, toggle } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const businessName =
    useLiveQuery(async () => (await db.settings.get("businessName"))?.value, []) ??
    "UstaCep";
  const openReminders = useLiveQuery(
    () => db.reminders.filter((r) => r.done === 0).count(),
    [],
  ) ?? 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setSearchOpen(false);
    window.scrollTo({ top: 0 });
  }, [route.path]);

  const bottomItems = NAV_ITEMS.filter((i) => i.bottom);

  return (
    <div className="min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-white/80 px-3 py-5 backdrop-blur-xl md:flex dark:border-slate-800 dark:bg-slate-900/70">
        <button
          type="button"
          className="mb-6 flex items-center rounded-xl px-2 py-1 text-left"
          onClick={() => navigate("/")}
        >
          <Logo size={40} withText subtitle={businessName} />
        </button>
        <nav className="flex flex-1 flex-col gap-1" aria-label="Ana menü">
          {NAV_ITEMS.filter((i) => i.path !== "/more").map((item) => {
            const Icon = item.icon;
            const active = isActive(route, item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={cn("nav-item", active && "nav-item-active")}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={19} strokeWidth={active ? 2.3 : 2} />
                <span className="flex-1 text-left">{item.label}</span>
                {item.path === "/reminders" && openReminders > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                    {openReminders}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="mt-4 rounded-2xl bg-gradient-to-br from-brand-600 to-sky-500 p-4 text-white">
          <p className="text-xs font-semibold opacity-80">Çevrimdışı hazır</p>
          <p className="mt-1 text-sm leading-snug font-bold">
            Tüm verileriniz cihazınızda güvende.
          </p>
          <button
            type="button"
            onClick={() => navigate("/reports")}
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-white/90 hover:text-white"
          >
            Yedek al <ChevronRight size={14} />
          </button>
        </div>
      </aside>

      <div className="md:pl-64">
        {/* Sticky top bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-slate-50/85 backdrop-blur-xl dark:border-slate-800/70 dark:bg-slate-950/80">
          <div className="pt-safe mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 md:px-8">
            <button
              type="button"
              className="flex items-center md:hidden"
              onClick={() => navigate("/")}
              aria-label="Ana sayfa"
            >
              <Logo size={34} withText />
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="ml-auto hidden w-full max-w-sm items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-400 transition hover:border-brand-300 hover:text-slate-600 md:flex dark:border-slate-800 dark:bg-slate-900 dark:hover:border-brand-700"
            >
              <Search size={17} />
              <span className="flex-1 text-left">Müşteri, bakım veya parça ara…</span>
              <kbd className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 dark:border-slate-700 dark:bg-slate-800">
                Ctrl K
              </kbd>
            </button>
            <div className="ml-auto flex items-center gap-1 md:ml-2">
              <button
                type="button"
                className="icon-btn md:hidden"
                onClick={() => setSearchOpen(true)}
                aria-label="Ara"
              >
                <Search size={20} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={toggle}
                aria-label={resolved === "dark" ? "Aydınlık temaya geç" : "Karanlık temaya geç"}
                title={resolved === "dark" ? "Aydınlık tema" : "Karanlık tema"}
              >
                {resolved === "dark" ? <Sun size={20} /> : <Moon size={20} />}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm ml-1 hidden md:inline-flex"
                onClick={() => navigate("/services?new=1")}
              >
                <Plus size={16} /> Yeni Bakım
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-28 md:px-8 md:pt-7 md:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/90 backdrop-blur-xl md:hidden dark:border-slate-800 dark:bg-slate-900/90"
        aria-label="Alt menü"
      >
        <div className="mx-auto flex max-w-lg items-stretch gap-1 px-2 py-1.5">
          {bottomItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.path === "/more"
                ? ["/more", "/parts", "/reminders", "/reports", "/settings"].some((p) =>
                    isActive(route, p),
                  )
                : isActive(route, item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={cn("bottom-nav-item", active && "bottom-nav-item-active")}
                aria-current={active ? "page" : undefined}
              >
                <span
                  className={cn(
                    "relative flex h-8 w-12 items-center justify-center rounded-xl transition",
                    active && "bg-brand-50 dark:bg-brand-500/15",
                  )}
                >
                  <Icon size={21} strokeWidth={active ? 2.4 : 2} />
                  {item.path === "/more" && openReminders > 0 && (
                    <span className="absolute top-0.5 right-1.5 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-900" />
                  )}
                </span>
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

/* ------------------------------- Global Search ------------------------------ */

function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const customers = useLiveQuery(() => db.customers.toArray(), []) ?? [];
  const services = useLiveQuery(() => db.services.toArray(), []) ?? [];
  const payments = useLiveQuery(() => db.payments.toArray(), []) ?? [];
  const parts = useLiveQuery(() => db.parts.toArray(), []) ?? [];

  useEffect(() => {
    if (open) setQ("");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const term = q.trim().toLocaleLowerCase("tr-TR");
  const nameOf = useMemo(
    () => new Map(customers.map((c) => [c.id, c.name])),
    [customers],
  );

  const foundCustomers: Customer[] = useMemo(() => {
    if (!term) return [];
    return customers
      .filter(
        (c) =>
          c.name.toLocaleLowerCase("tr-TR").includes(term) ||
          c.phone.includes(term.replace(/\D/g, "")) ||
          (c.address ?? "").toLocaleLowerCase("tr-TR").includes(term),
      )
      .slice(0, 5);
  }, [customers, term]);

  const foundServices: ServiceRecord[] = useMemo(() => {
    if (!term) return [];
    return services
      .filter(
        (s) =>
          s.title.toLocaleLowerCase("tr-TR").includes(term) ||
          (s.device ?? "").toLocaleLowerCase("tr-TR").includes(term) ||
          (nameOf.get(s.customerId) ?? "").toLocaleLowerCase("tr-TR").includes(term),
      )
      .slice(0, 5);
  }, [services, term, nameOf]);

  const foundParts: Part[] = useMemo(() => {
    if (!term) return [];
    return parts
      .filter(
        (p) =>
          p.name.toLocaleLowerCase("tr-TR").includes(term) ||
          (p.code ?? "").toLocaleLowerCase("tr-TR").includes(term) ||
          (p.category ?? "").toLocaleLowerCase("tr-TR").includes(term),
      )
      .slice(0, 5);
  }, [parts, term]);

  if (!open) return null;

  const hasAny = foundCustomers.length + foundServices.length + foundParts.length > 0;

  function go(path: string) {
    onClose();
    navigate(path);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/55 px-4 pt-[10vh] backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Genel arama"
        className="animate-sheet-in flex max-h-[75dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
          <Search size={19} className="shrink-0 text-slate-400" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Müşteri, telefon, bakım, parça ara…"
            className="flex-1 bg-transparent text-[15px] text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
            aria-label="Arama metni"
          />
          <button type="button" onClick={onClose} className="icon-btn h-8 w-8" aria-label="Kapat">
            <X size={17} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {!term && (
            <p className="px-3 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
              İsim, telefon, cihaz, bakım başlığı veya parça kodu yazın.
            </p>
          )}
          {term && !hasAny && (
            <EmptyState title="Sonuç bulunamadı" text={`"${q}" için kayıt yok.`} />
          )}
          {foundCustomers.length > 0 && (
            <SearchGroup title="Müşteriler">
              {foundCustomers.map((c) => {
                const bal = customerBalance(c.id, services, payments);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => go(`/customers/${c.id}`)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">
                      {initials(c.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{c.name}</span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        {formatPhone(c.phone)}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "text-xs font-bold tabular-nums",
                        bal > 0
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-600 dark:text-emerald-400",
                      )}
                    >
                      {formatTRY(bal)}
                    </span>
                  </button>
                );
              })}
            </SearchGroup>
          )}
          {foundServices.length > 0 && (
            <SearchGroup title="Bakımlar">
              {foundServices.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => go(`/services?q=${encodeURIComponent(s.title)}`)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                    <Wrench size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{s.title}</span>
                    <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                      {nameOf.get(s.customerId) ?? "-"} · {s.date}
                    </span>
                  </span>
                </button>
              ))}
            </SearchGroup>
          )}
          {foundParts.length > 0 && (
            <SearchGroup title="Parçalar">
              {foundParts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => go(`/parts?q=${encodeURIComponent(p.name)}`)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
                    <Package size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{p.name}</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      {p.code ? `${p.code} · ` : ""}Stok: {p.stock} {p.unit}
                    </span>
                  </span>
                  <span className="text-xs font-bold tabular-nums">{formatTRY(p.price)}</span>
                </button>
              ))}
            </SearchGroup>
          )}
        </div>
      </div>
    </div>
  );
}

function SearchGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-2">
      <p className="px-3 pt-2 pb-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
        {title}
      </p>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}
