# UstaCep — Uygulama Planı

Tarih: 2026-12-16 · Durum: Tamamlandı

1. **Proje iskeleti:** Vite + React + TS + Tailwind v4 + Dexie + PWA eklentisi; `package.json`, `tsconfig`, `vite.config.ts`, `.gitignore`, `index.html`.
2. **Tema ve marka:** `src/index.css` (Tailwind `@theme`, bileşen sınıfları, animasyonlar), `public/icon.svg` + `maskable.svg`, `scripts/generate-icons.mjs` ile PNG üretimi.
3. **Veri katmanı:** `types.ts`, `db/db.ts`, `db/repo.ts` (müşteri, parça, bakım, tahsilat, hatırlatıcı, ayar, yedek, demo veri, içe aktarma).
4. **Yardımcılar:** `format.ts`, `calc.ts`, `vcard.ts`, `backup.ts`, `excel.ts` (xlsx tembel import).
5. **Çekirdek arayüz:** `ui.tsx`, `Logo`, `Layout` (yan menü + alt menü + global arama), `IncomeChart`, `theme.tsx`, `router.ts`.
6. **Formlar:** `CustomerFormModal`, `ServiceFormModal` (katalog/serbest parça, stok uyarısı, peşin tahsilat), `PaymentModal`.
7. **Sayfalar:** Dashboard, Customers, CustomerDetail, Services, Finance, Parts, Reminders, Reports, Settings, More; `App.tsx` ve `main.tsx` yönlendirmesi + service worker kaydı.
8. **Testler:** `calc`, `format`, `vcard`, `backup`, `excel`, `repo` (fake-indexeddb), `ui` bileşen testleri; `src/test/setup.ts`.
9. **Doğrulama:** `npm run lint`, `npm test` (60 test), `npm run build` (PWA service worker dahil).
10. **Dokümantasyon:** README, tasarım dokümanı, bu plan.
11. **Yayın:** Git deposu başlatma, commit, `Morga13/UstaCep` GitHub deposuna push.
