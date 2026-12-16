# UstaCep — Tasarım Dokümanı

Tarih: 2026-12-16

## Amaç

Teknisyenlerin (kombi, klima, tesisat, elektrik, beyaz eşya) günlük işini tek uygulamadan yönetmesi: müşteri kayıtları, bakım geçmişi, kullanılan parçalar, stok, tahsilat, hatırlatıcı ve raporlama. İlk sürüm tarayıcıda çalışan, kurulum gerektirmeyen bir PWA'dır; veritabanı sunucusu yoktur.

## Kapsam Dışı (v1)

- Bulut hesabı, senkronizasyon, çoklu kullanıcı, yetkilendirme.
- Fatura/e-arşiv entegrasyonu, yazıcı, SMS/WhatsApp otomatik gönderimi.
- Native mağaza yayını (Capacitor için yapı hazır; sonraki sürüm).

## Mimari

- **Katmanlar:** `pages` (ekranlar) → `components` (form/modal/UI) → `db/repo.ts` (tek veri kapısı) → `db/db.ts` (Dexie) → IndexedDB.
- **Neden repository katmanı?** İleride Supabase gibi bir bulut adaptörü eklenmek istendiğinde yalnızca `repo.ts` karşılığı yazılır; ekranlar değişmez.
- **Yönlendirme:** Bağımlılık eklememek için küçük hash router (`#/customers/:id`). Her sayfa derin bağlantılanabilir.
- **Temel hesaplar** (`utils/calc.ts`) saf fonksiyonlardır ve birim testlerle doğrulanır:
  - Bakım toplamı = işçilik + parça toplamı − indirim (en az 0).
  - Müşteri bakiyesi = müşterinin tüm bakım toplamları − tüm tahsilatları. Pozitif = borçlu.
  - Stok tüketim farkı = yeni parça miktarları − önceki miktarlar (parça bazında toplanır).
  - Durum: ödenen ≤ 0 → Açık; ödenen ≥ toplam → Ödendi; aksi halde Kısmi.

## Veri Modeli

| Tablo | Anahtar | Alanlar (özet) |
| --- | --- | --- |
| customers | id | name, phone, phone2?, address?, district?, city?, note?, createdAt, updatedAt |
| parts | id | name, code?, category?, unit, price, cost, stock, minStock, createdAt, updatedAt |
| services | id | customerId, title, device?, date, laborCost, parts[{partId?, name, qty, unitPrice}], discount, note?, createdAt, updatedAt |
| payments | id | customerId, serviceId?, amount, date, method(nakit/kart/havale/diger), note?, createdAt |
| reminders | id | customerId?, title, dueDate, note?, done(0/1), createdAt |
| settings | key | value (businessName, ownerName, ownerPhone, lastBackupAt) |

Telefonlar `normalizePhone` ile 10 haneye indirgenir (baştaki 0 ve +90 atılır). Tarihler yerel `YYYY-MM-DD` biçimindedir; saat dilimi kayması olmaz.

## Veri Bütünlüğü Kuralları

- Bakım ekleme: seçili katalog parçaları stoktan düşülür; stok 0'ın altına inmez.
- Bakım düzenleme: eski ve yeni parça miktarları arasındaki fark uygulanır (aynı parça birden fazla satırda toplanır).
- Bakım silme: kullanılan parçalar stoğa geri eklenir. Bağlı tahsilatlar silinmez, müşteri bakiyesine genel ödeme olarak yansır.
- Müşteri silme: müşteri + bakımları + tahsilatları + hatırlatıcıları tek işlemde silinir (stoklar geri yüklenmez).
- Parça silme: katalogdan çıkar; bakım kayıtlarındaki ad ve fiyat kopyası korunur.
- Tahsilat: tutar > 0 zorunlu; silinince bakiye yeniden hesaplanır.

## Arayüz ve Tasarım Sistemi

- **Marka:** UstaCep; ikon, lacivert-çivit (`#4f46e5`) → gök mavisi (`#0ea5e9`) geçişli yuvarlatılmış kare içinde açılı beyaz alet (wrench) figürü. SVG'den `sharp` ile 192/512/maskable/apple-touch PNG üretilir.
- **Renkler:** Tailwind `brand` paleti (indigo), slate nötrler, emerald/amber/rose anlam renkleri. Açık ve koyu tema; sistem tercihi desteklenir, seçim `localStorage`'da saklanır.
- **Yerleşim:** Mobilde üstte başlık + altta sabit 5 sekmeli alt menü (Panel, Müşteriler, Bakımlar, Kasa & Cari, Diğer). Masaüstünde sol sabit kenar çubuğu + `Ctrl+K` global arama.
- **Bileşenler:** `ui.tsx` içinde Button, Input, Select, Textarea, Field, Badge, Card, Modal (alt sayfa gibi açılır), Toast, Confirm, EmptyState, Segmented. Formlar modal içinde; silme işlemleri onay ister.
- **Erişilebilirlik:** Semantik butonlar, `aria-label`/`aria-current`/`aria-modal`, klavye ile kapatma (Escape), görünür odak halkaları, `prefers-reduced-motion` desteği, yeterli dokunma hedefleri, Türkçe `lang="tr"`.
- **Türkçe biçimler:** `tr-TR` para (`1.234,50 ₺`), tarih (`9 Mar 2026`), göreli gün etiketleri, telefon (`0555 123 45 67`).

## Raporlama ve Yedek

- Excel: Müşteriler (cari bakiye dahil), Bakımlar (toplam/ödenen/kalan/durum), Tahsilatlar, Parçalar sayfaları. `xlsx` dinamik import ile yalnızca gerektiğinde yüklenir.
- JSON yedek: sürüm 1, tüm tablolar; geri yüklemede şema doğrulanır ve mevcut veriler değiştirilir.
- Müşteri içe aktarma: `.vcf` (FN/N/TEL/ADR/NOTE) ve Excel/CSV başlık eşleştirmesi; mevcut telefonlar atlanır.

## Test Stratejisi

- Birim: `calc`, `format`, `vcard`, `backup`, `excel`.
- Entegrasyon: `repo` — fake-indexeddb ile stok düşümü/düzeltme/geri yükleme, bakiye, yedek turu, ayarlar.
- Bileşen: Logo, Button, Badge, EmptyState, Modal.
- Komutlar: `npm test`, `npm run lint` (tsc), `npm run build`.

## Riskler ve Sonraki Adımlar

- Tarayıcı verisi temizlenirse kayıtlar kaybolur → düzenli JSON yedeği ve ileride otomatik/hatırlatmalı yedek.
- `localStorage`/`IndexedDB` gizli modda sınırlı olabilir → kullanıcıya uyarı eklenebilir.
- Sonraki sürüm: Capacitor paketi, bulut senkronizasyon adaptörü, PDF fatura/servis formu, çoklu cihaz.
