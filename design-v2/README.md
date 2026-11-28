# Agentic IDE v2 · Tarayıcı demosu

Depo kökünden `npm ci` ve `npm run dev:demo-v2` çalıştırıp [v2 demosunu](http://127.0.0.1:5174/) aç.
Üretim derlemesi `npm run build:demo-v2` ile oluşur. [Electron v1](../README.md#running-the-app) normal
masaüstü girişinden açılır. [Claude Design v2 taslağı](https://claude.ai/design/p/95a6ad9b-248b-4ea6-bc75-4ba8cf52bfbb?file=Agentic+IDE.dc.html)
üç panelli düzenin görsel referansıdır.

V2, v1 ile aynı sentetik `auth-lab` dosyalarını, Monaco’yu ve görev durum mantığını kullanır.
Dosya kayıtları, görevler ve geçmiş sekmenin belleğinde tutulur. Yardım menüsünde ilk görev rehberi,
süresi dolan onay ve çakışmalı geri alma alıştırmaları bulunur. `?adim=1` ile `?adim=7` arasındaki
adresler karşılaştırma için önceden hazırlanmış başlangıç durumlarını açar.

## V1 ve v2 akış karşılaştırması

Aynı `auth-lab` başlangıcıyla Chromium’da 1280×800 boyutunda gözlemlendi. Bir işlem, bir
düğme, sekme veya dosya satırının etkinleştirilmesini ifade eder.

| Görev | V1 tarayıcı önizlemesi | V2 tarayıcı demosu |
| --- | --- | --- |
| Açılıştan henüz sekmede olmayan `token.ts` dosyasına ulaş | 3 işlem, klasör ağacı penceresi açılır | 2 işlem, sürekli gezginden açılır |
| İstekten sonraki ilk diff’i aç, engeli kaldır, temiz diff’i incele ve onayla | 4 işlem, Diff → Güvenlik → Diff pencereleri | 4 işlem, görev paneli ile editör sekmesi arasında çalışır |
| Onayı uygula ve seti geri al | Uygulama ve geri alma ayrı işlemlerdir | Uygulama ve geri alma ayrı işlemlerdir |

## Doğrulama

```powershell
npx playwright install chromium
npm run test:demo-v2
npm run build
npm run test:e2e
```

V2 tarayıcı testleri klavye ile görev döngüsünü, onay süresini ve engelleri, geri alma çakışmasını,
salt okunur geçmişi, beş dosya sınırını, rehberi, tema kontrastını ve dar pencereyi kapsar.
