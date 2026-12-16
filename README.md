# UstaCep

Teknisyenler ve servis ustaları için müşteri, bakım, yedek parça, stok ve tahsilat yönetimi.
Tarayıcıda çevrimdışı çalışan modern bir PWA. Veriler cihazda (IndexedDB) saklanır; sunucu veya hesap gerektirmez.

## Özellikler

- **Panel:** Aylık tahsilat, toplam alacak, açık bakım, müşteri sayısı, son 6 ay grafiği, kritik stok ve hatırlatıcı özeti.
- **Müşteriler:** Ekleme, düzenleme, silme, arama; telefon doğrulama ve biçimleme; ara, WhatsApp, harita ve yol tarifi bağlantıları.
- **İçe aktarma:** Rehber `.vcf` (vCard) dosyası veya Excel/CSV (`Ad Soyad`, `Telefon` sütunları). Aynı telefon numarası otomatik atlanır.
- **Müşteri detay:** Cari bakiye, hareket geçmişi (bakım + tahsilat zaman çizelgesi), bakım başına kalan tutar.
- **Bakımlar:** İşçilik, katalogdan parça veya serbest kalem, indirim, peşin tahsilat seçeneği. Parçalar kayıt anında stoktan düşer; düzenleme/silmede fark otomatik düzeltilir.
- **Kasa & Cari:** Tahsilat ekleme/silme (nakit, kart, havale, diğer), ödeme yöntemine göre filtre, borçlu listesi.
- **Parçalar & Stok:** Katalog, alış/satış fiyatı, kâr marjı, kritik stok uyarısı, hızlı stok artır/azalt.
- **Hatırlatıcılar:** Açık/tamamlanan sekmeleri, geciken ve bugünkü uyarılar, müşteriye bağlama.
- **Raporlar & Yedek:** 4 sayfalı Excel (`.xlsx`) raporu, tam JSON yedeği alma ve geri yükleme.
- **Ayarlar:** İşletme adı/yetkili/telefon, açık-koyu-sistem teması, örnek veri yükleme, tüm verileri silme.
- **PWA:** Ana ekrana ekleme, çevrimdışı önbellek, otomatik güncelleme. Telefonda alt menü, masaüstünde yan menü ve `Ctrl+K` global arama.

## Teknoloji

Vite 8, React 19, TypeScript, Tailwind CSS v4, Dexie (IndexedDB), vite-plugin-pwa, SheetJS (xlsx, tembel yüklenir), lucide-react, Vitest + Testing Library.

## Kurulum

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # dist/ üretir (tsc + vite build + service worker)
npm run preview  # üretim çıktısını önizler
npm test         # Vitest
npm run lint     # tsc --noEmit
npm run icons    # public/*.png ikonlarını SVG'den üretir
```

Not: Bu kabukta Node PATH'te olmayabilir; `npm.cmd` kullanın veya `C:\Program Files\nodejs` klasörünü PATH'e ekleyin.

## Proje Yapısı

```
src/
  types.ts            Ortak veri tipleri
  theme.tsx           Tema sağlayıcısı (light/dark/system)
  router.ts           Hash tabanlı yönlendirme
  db/
    db.ts             Dexie veritabanı şeması
    repo.ts           Tüm veri işlemleri (stok düşümü, bakiye, yedek, demo veri)
  utils/
    format.ts         ₺, tarih, telefon, WhatsApp/harita bağlantıları
    calc.ts           Toplam, bakiye, stok farkı, aylık tahsilat
    vcard.ts          vCard (.vcf) ayrıştırıcı
    backup.ts         JSON yedek doğrulama ve indirme
    excel.ts          Excel raporu ve müşteri içe aktarma (xlsx tembel yüklenir)
  components/         Logo, Layout, PaymentModal, ServiceFormModal, CustomerFormModal, IncomeChart, ui.tsx
  pages/              Dashboard, Customers, CustomerDetail, Services, Finance, Parts, Reminders, Reports, Settings, More
  test/setup.ts       Vitest kurulumu (fake-indexeddb, jest-dom)
public/               icon.svg, maskable.svg, üretilen PNG ikonlar
scripts/              generate-icons.mjs (sharp)
docs/superpowers/     Tasarım ve uygulama planı
```

## Veri ve Yedekleme

Tüm kayıtlar cihazın IndexedDB veritabanında (`ustacep`) tutulur. Cihaz değiştirmeden veya tarayıcı verilerini temizlemeden önce **Raporlar & Yedek → Yedek İndir** ile JSON yedeği alın. Geri yükleme mevcut verilerin üzerine yazar.

## Lisans

Özel proje. Tüm hakları saklıdır.
