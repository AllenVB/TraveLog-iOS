# ✈ TraveLog — iOS (Expo)

Gezi günlüğü uygulamasının iPhone sürümü. Android/Java sürümünün ([AllenVB/TraveLog](https://github.com/AllenVB/TraveLog)) özelliklerini taşır; Expo SDK 58 + React Native ile yazıldığı için aynı kod Android'de de çalışır.

## Öne çıkanlar

- **Instagram tarzı gezinme** — dört ana sayfa (Anılar, Harita, Takvim, Profil) yana kaydırılarak değişir; alttaki cam sekme çubuğunun göstergesi parmağı takip eder.
- **Tek elle kullanım** — sekmeler, "+" düğmesi ve kaydet çubuğu başparmağın erişeceği altta; detay ekranından ekranın herhangi bir yerinden sağa kaydırarak geri dönülür; form ekranları aşağı çekilerek kapanır.
- **Liquid Glass** — iOS 26+'da sistemin gerçek Liquid Glass malzemesi (`expo-glass-effect`); tab çubuğu ile "+" düğmesi tek bir `GlassContainer` içinde birbirine akar. Eski iOS sürümlerinde buzlu cam (blur) yedeği kullanılır.
- **Anılar** — kapak fotoğraflı kartlar, çift dokunuşla beğenme (kalp animasyonu), uzun basınca işlem menüsü, arama, filtre (anı/favori/plan), sıralama, "bu gün X yıl önce" kartı.
- **Anı ekleme** — çoklu fotoğraf (galeri/kamera, kapak seçimi), şehir arama otomatik tamamlama, "Konumumu kullan", o günün hava durumu (geçmiş gün için arşiv, plan için tahmin), şehirdeki ünlü yerlerin önerisi.
- **Harita** — Apple Maps üzerinde renkli pinler (anı/favori/plan), kronolojik rota çizgisi, kaydırılabilir cam kartlar.
- **Takvim** — Pazartesi başlangıçlı ay görünümü, anı/plan noktaları, gün listesi.
- **Profil** — istatistikler, en çok gidilen şehirler, PDF gezi günlüğü dışa aktarma.
- **Hatırlatıcılar** — plan gününden bir gün önce ve plan günü 09:00'da; geçmiş yıllardaki aynı gün anıları. Tamamen yerel bildirim.
- **Gizlilik** — veriler yalnızca cihazda (SQLite + uygulama klasörü), hesap/sunucu yok, isteğe bağlı Face ID kilidi, uygulama değiştiricide içerik bulanıklaştırılır. API anahtarı yok (Open-Meteo anahtarsız).

## Geliştirme

Gereken: güncel bir Node (sistemdeki Node 20 SDK 58 için eski kalıyor; `AppData\Local\node-portable` altındaki Node 24'ü PATH'in başına ekle).

```powershell
npm install
npx expo start
```

iPhone'da **Expo Go** ile QR kodu okut. İzin metinleri, ikon ve gizlilik manifesti gibi `app.json` ayarları Expo Go'da değil, EAS build'inde devreye girer.

```powershell
npm run typecheck
npm run lint
npm test
```

## Yapı

```
app/                 expo-router ekranları
  index.tsx          ana sayfa: PagerView + cam sekme çubuğu
  memory/[id].tsx    anı detayı (fotoğraf galerisi, yerler, harita)
  memory/edit.tsx    anı ekleme/düzenleme (modal)
  settings.tsx       ayarlar, izinler, veri silme (modal)
  onboarding.tsx     ilk açılış
src/
  pages/             ana sayfadaki dört sayfa
  components/        Glass*, MemoryCard, LockGate, ui
  db/                SQLite şeması (sürümlü migration) ve sorgular
  services/          fotoğraf, hava/geocoding, yerler, bildirim, PDF
  lib/               saf mantık (tarih, istatistik, hatırlatıcı planı) — testli
plugins/             push entitlement'ını kaldıran config plugin
```

## App Store'a yayınlama (Windows'tan, Mac gerekmez)

1. **Apple Developer Program** üyeliği (yıllık 99 $) — developer.apple.com.
2. `app.json` → `ios.bundleIdentifier` değerini (`com.allenvb.travelog`) kendi kimliğinle değiştir; benzersiz olmalı.
3. EAS CLI ile giriş:
   ```powershell
   npm install -g eas-cli
   eas login
   eas init
   ```
4. App Store Connect kaydını ilk `eas submit` sırasında EAS oluşturabilir (ya da elle oluşturup numarasını `eas.json` → `submit.production.ios.ascAppId` alanına yaz).
5. Bulutta iOS build (sertifika ve provisioning profile'ı EAS kendisi oluşturur):
   ```powershell
   eas build --platform ios --profile production
   ```
6. TestFlight / App Store'a gönder:
   ```powershell
   eas submit --platform ios --profile production
   ```
7. App Store Connect'te doldur:
   - **Gizlilik politikası URL'si** — `PRIVACY.md`'yi herkese açık bir yerde yayınla (ör. GitHub Pages) ve destek e-postasını ekle.
   - **App Privacy** anketi → **"Data Not Collected"** (uygulama hiçbir veri toplamıyor).
   - **Yaş sınırı** anketi → hepsi "Hayır" (4+).
   - Ekran görüntüleri: 6.9" (1320×2868) zorunlu; TestFlight build'inden çek.
   - Şifreleme sorusu `usesNonExemptEncryption: false` ile otomatik yanıtlanır.

Hazır olanlar: Türkçe izin açıklamaları (Kamera, Fotoğraflar, Konum, Face ID), `PrivacyInfo.xcprivacy` (required-reason API'ler), arka planda konum yok, kullanılmayan push yetkisi kaldırıldı, uygulama içinden tüm verileri silme.

## Bilinen sınırlar

- **Android'de harita** Google Maps API anahtarı ister (`android.config.googleMaps.apiKey`); iOS Apple Maps kullanır, anahtar gerekmez.
- Ana ekran widget'ı (Android sürümünde vardı) iOS'ta native WidgetKit hedefi gerektirdiği için bu sürümde yok.
- Veriler cihazda tutulur; iCloud yedeği iOS'un standart cihaz yedeğiyle alınır, cihazlar arası senkron yok.
