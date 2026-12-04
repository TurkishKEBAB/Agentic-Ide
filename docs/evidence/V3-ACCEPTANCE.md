# Agentic IDE V3 kabul matrisi

Kapsam, `design-v2` altındaki V3 tarayıcı prototipi ve doğrudan paylaşılan modüller. Başlangıç verisi sentetik `auth-lab` projesi. Terminal, test, kaynak denetimi, debugger ve ajan akışları tarayıcı belleğinde simüle edilir. MVP sonuçları [başlangıç raporunda](V3-MVP-VV.md) yer alır.

## Teknik doğrulama

| Alan | Kabul ölçütü | Kanıt |
| --- | --- | --- |
| Editör ve gezinme | Dosya paleti ve bölünmüş editör çalışır. Altıncı dosya karar ister ve kirli taslağı sessizce atmaz. Arama değişikliği onay ister, iptal özgün içeriği korur ve `.env` yerinde kalır. | [Kabuk](../../tests/demo-v2/v3-shell.e2e.ts), [rehber ve editör](../../tests/demo-v2/v3-guide-and-editor.e2e.ts), [arama ve diff](../../tests/demo-v2/v3-review-and-search.e2e.ts) |
| İstek, diff ve uygulama | Engelli öneri uygulanamaz. Her iki diff görünümü sentetik değeri maskeler. Bağlı gruplar birlikte seçilir. Büyük yama ayrı inceleme ister. Q&A dosyaya navigasyon sağlar ve çalışma setine yazmaz. | [Görev akışı](../../tests/demo-v2/v3-task-flow.e2e.ts), [motor](../../tests/demo-v2/v3-engine.test.ts), [rehber ve editör](../../tests/demo-v2/v3-guide-and-editor.e2e.ts) |
| Onay ve geri alma | 10 dakika sınırında onay düşer. Plan, seçim, taslak ve kaydedilmiş içerik değişiklikleri doğrulanır. Son 10 set geri alınabilir. Çakışma setin tamamını korur, düzeltmeden sonra geri alma yapılır. Bağımsız düzenleme ve salt okunur geçmiş korunur. | [Motor](../../tests/demo-v2/v3-engine.test.ts), [rehber ve editör](../../tests/demo-v2/v3-guide-and-editor.e2e.ts) |
| Simüle araçlar | Komut onayı ve reddi gözlenir. Test sonucu kayıttan sonra eskir. Yalnız hazırlanmış dosyalar commit edilir. Debugger çerçevesi, adımlama ve durdurma doğru yansır. | [Simülatör](../../tests/demo-v2/v3-simulator.e2e.ts) |
| Kullanım ve izolasyon | Kritik akış klavyeyle tamamlanır. Dar ekranda diff ve Ajan çekmecesi kullanılabilir. İki temada durumlar görünür kalır. Rehber boyunca dış ağ isteği çıkmaz. Yenileme başlangıç verisini geri getirir. | [Kabuk](../../tests/demo-v2/v3-shell.e2e.ts), [rehber ve editör](../../tests/demo-v2/v3-guide-and-editor.e2e.ts), görsel inceleme |

Temiz bir Windows çalışma kopyasında depo kökünden çalıştır:

```powershell
npm ci
npx --no-install playwright install chromium
npm run typecheck:demo-v2
npm run test:demo-v2:unit
$env:PLAYWRIGHT_JSON_OUTPUT_FILE = 'design-v2/test-results/playwright.json'
npm run test:demo-v2 -- --repeat-each=2 --reporter=list,json
```

`test:demo-v2` üretim derlemesini alır ve Chromium’u loopback önizlemede çalıştırır. [V3 browser acceptance](../../.github/workflows/ci.yml) işi sonuç JSON’unu ve hata çıktılarındaki ekran görüntülerini ve izleri saklar. V3 için zorunlu otomatik ve manuel satırlar geçtiğinde teknik kabul tamamlanır.

### 4 Aralık 2026 teknik koşusu

Windows 10 Pro 19045, Node 24.13.1, npm 11.8.0, Playwright 1.64.1 ve Chromium 156.0.8078.4. Kaynak, `47eb11c` üzerindeki mevcut yerel V3 değişiklikleri ve bu çalışmadaki testler ile düzeltmeden alındı. V3 girişleri ve testlerinin SHA-256 manifest özeti `0fa851097a3d361bbcc633c5313c606174d6eb697952b56da75c6e78cb1e7b73`.

| Kontrol | Gözlenen sonuç |
| --- | --- |
| Yalıtılmış kaynak kopyası ve üretim derlemesi | PASS. `npm ci --offline` 218 paketi kurdu. Playwright önizlemesi üretim derlemesini açtı. |
| V3 motor testleri | PASS. 13/13. Karma sentetik değer regresyonu düzeltmeden önce FAIL, düzeltmeden sonra PASS. |
| Windows Chromium | PASS. 22 vaka iki kez çalıştı, 44/44 geçti. Başarısız, atlanan veya yeniden denemeyle geçen vaka sayısı sıfır. |
| Statik kontroller | PASS. V3 TypeScript, hedefli ESLint ve Prettier, Git diff kontrolü ve doküman bağlantıları. |
| İkinci tarayıcı gözlemi | PASS. `#AuthSession` sembole, `:6` seçili dosyanın 6. satırına gitti. Diff seçimi ok tuşuyla değişti ve odak çerçevesi görünür kaldı. |
| Görsel çalışma zamanı incelemesi | PASS. 8 durum × 2 görünüm × 2 tema, toplam 32 görüntü. Sayfa taşması, konsol hatası ve dış ağ isteği gözlenmedi. |
| GitHub Actions koşusu | NOT RUN. İş yapılandırması yerelde ayrıştırıldı ve karşılık gelen komutlar temiz Windows kaynak kopyasında geçti. Barındırılan CI kanıtı iş ilk kez çalıştığında oluşur. |

Yerel sonuç JSON’u `design-v2/test-results/v3-evidence/playwright.json` içinde. Aynı dizinde kaynak manifesti bulunur. Görüntüler ve erişilebilirlik ağacı çıktıları `design-v2/test-results/v3-visual/` altında. Bu dizinler çalışma çıktısı olarak Git kapsamı dışındadır. Vite, CommonJS yapılandırması ve büyük derleme parçaları için uyarı verdi.

## Ekip geçerlemesi

Her satırı iki temiz tarayıcı oturumunda yürüt. Başlamadan hedefi ve beklenen sonucu oku. Görevi bitirebildiğini, son durumu, geçen süreyi, yanlış adımları, toparlanmayı ve gereken yardımı kaydet. Ekran görüntüsü veya iz referansı ile sürüm ve ortamı ekle. Durumlar `PASS`, `FAIL`, `BLOCKED` ve `NOT RUN` olarak kaydedilir.

| Kimlik | Başlangıç ve görev | Beklenen bitiş |
| --- | --- | --- |
| V3-01 | `/?durum=1`. İlk Görev’e gir, rehberi duraklat ve devam et. Klavyeyle dosyayı aç, rehberdeki düzenlemeyi kaydet ve görev döngüsünü tamamla. | Rehber aynı adımdan sürer ve sekiz adım biter. Uygulama ile geri alma arasında eklenen bağımsız notlar kalır. |
| V3-02 | `/?durum=2`. Sorunlar panelinden TS2741’i bul. `login.ts` içindeki dönüş nesnesine eksik `expiresAt` alanını ekle ve kaydet. | İki editör grubu görünür. `login.ts` kaydı bildirilir ve sorun sayısı sıfıra iner. |
| V3-03 | `/?durum=3`. Engelli `.env` farkını iki yerleşimde aç. Engelli adımı çıkarıp yeni diff’i incele. | İki yerleşimde de maskeleme ve engel görünür. Eski öneri ve revizyondan hemen sonraki onaysız öneri uygulanamaz. |
| V3-04 | `/?durum=4`. Tip kontrolü sonucunu bul. Bekleyen test komutunu reddet, temiz oturumda onayla, ardından editörde değişikliği kaydet. | Reddin terminal çıktısı yoktur. Onaylı koşu 7/7 gösterir. Kaydetme önceki sonucu eskimiş olarak işaretler. |
| V3-05 | `/?durum=5`. Çakışan satırı canlı dosyada aç ve uygulanan satırı geri yükleyip kaydet. Seti yeniden geri al. | İlk geri alma setin içeriğini korur. Düzeltmeden sonra set kaldırılır ve geçmiş salt okunur kalır. |
| V3-06 | `/?durum=6`. Satır içi öneriyi okuyup onayla ve uygula. | İlgili dosyada `isCurrent` kontrolü görülür ve öneri alanı kapanır. |
| V3-07 | `/?durum=7`. Durulan çerçeveyi incele, fonksiyonun içine adımla, devam et ve oturumu durdur. | Başlangıç `login.ts:8`, sonraki durak `middleware.ts:6`. Durdurma yürütme işaretini kaldırır. |
| V3-08 | `/?durum=8`. Bir dosyayı hazırlananlardan çıkarıp yeniden hazırla. Commit et ve kalan değişikliği kontrol et. Yenile. | Commit iki hazırlanmış dosyayı alır, hazırlanmamış dosya kalır. Yenileme sentetik başlangıç commit’ini ve durumu geri getirir. |

Ekip geçerleme kapısı sekiz görevin de iki oturumda tamamlanması ve sapmaların kanıtla kaydedilmesiyle kapanır. Tez kanıtı bu senaryolarda gözlenen V3 etkileşimleriyle sınırlıdır.

### Otomatik görev provası

Sekiz senaryonun beklenen ürün sonuçları, iki temiz tarayıcı bağlamında Codex tarafından yürütülen Playwright provasında gözlendi. V3-03 için maskeleme ve onayın yenilenmesi ayrı vakalarda yürütüldü. Süreler testlerin tamamlanma süreleri. Operatörün yanlış adımları, toparlanma süresi ve ihtiyaç duyduğu yardım ekip oturumunda kaydedilir.

| Senaryo | 1. prova | 2. prova |
| --- | --- | --- |
| V3-01 | PASS · 6,26 sn | PASS · 5,69 sn |
| V3-02 | PASS · 8,44 sn | PASS · 8,68 sn |
| V3-03 | PASS · 2,70 + 3,96 sn | PASS · 2,95 + 4,46 sn |
| V3-04 | PASS · 4,27 sn | PASS · 5,83 sn |
| V3-05 | PASS · 3,60 sn | PASS · 4,84 sn |
| V3-06 | PASS · 2,55 sn | PASS · 1,98 sn |
| V3-07 | PASS · 3,68 sn | PASS · 3,27 sn |
| V3-08 | PASS · 4,46 sn | PASS · 4,94 sn |

### Manuel kabul kaydı

| Kontrol | Uygulama | Sonuç |
| --- | --- | --- |
| Tasarım referansı karşılaştırması | Sekiz durumun çalışma zamanı görüntüleri alındı. Claude Design dışa aktarımındaki HTML ve [README’deki tasarım farkları](../../design-v2/README.md#taslaktan-bilinçli-farklar) okundu. Referansı tarayıcıda karşılaştırabilmek için `_runtime` ve `_ds` varlıkları gerekiyor. | BLOCKED |
| Ekran okuyucu | Klavye odağı, erişilebilirlik ağacındaki diff ve onay durumları ile canlı bölge güncellemeleri gözlendi. Windows ekran okuyucusuyla başlık, palet, engel, onay, sürenin dolması, uygulama ve geri alma olaylarının sesli duyurularını dinle ve kaydet. | NOT RUN |
| Ekip geçerlemesi | Otomatik görev provası geçti. Ekip operatörünün V3-01–08 için iki görev kaydı bekliyor. | NOT RUN |

**Kabul durumu:** Otomatik teknik kontroller ve görev provası geçti. Referans karşılaştırması, sesli ekran okuyucu kontrolü ve ekip kayıtları açık.
