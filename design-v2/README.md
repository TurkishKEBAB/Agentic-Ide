# Agentic IDE v3 · Masaüstü ve tarayıcı arayüzü

Depo kökünden `npm ci` ve `npm run dev:demo-v2` çalıştırıp [v3 demosunu](http://127.0.0.1:5174/) aç.
Üretim derlemesi `npm run build:demo-v2` ile oluşur. [Electron uygulaması](../README.md#running-the-app)
da aynı v3 arayüzünü yükler; önceki v1 arayüzü (`design-prototype/`) kaldırıldı. Görsel ve davranışsal referans, Claude Design ile hazırlanan
[Agentic IDE v3 taslağıdır](https://claude.ai/artifact/5C9ZmDDzhyjDpF7jmnw1W2).

Demo, sentetik `auth-lab` dosyalarını ve Monaco’yu kullanır.
Dosyalar, görevler ve geçmiş sekmenin belleğinde tutulur; sayfa yenilenince proje ilk hâline döner.
Ağ isteği yapılmaz. Görünüm “Industry” tasarım sistemini izler: köşesiz kutular, blueprint köşe
işaretleri, Barlow ve Barlow Condensed yazı tipleri, koyu ve açık tema.

## Masaüstü kipi

Electron’da `window.agentIde` köprüsü bulunduğunda v3 iki kiple çalışır:

- **Deneme projesi:** tarayıcı demosuyla aynı bellek içi `auth-lab`, rehber, alıştırmalar ve
  simüle ajan.
- **Yerel klasör:** başlıktaki klasör düğmesi ya da `Ctrl O` ile seçilir. Dosyalar ana süreçteki
  çalışma alanı sınırından okunur ve yalnızca `Ctrl S` ile diske yazılır. Disk sürümü değiştiyse
  **Dosya değişti** penceresi taslağı korur. Karışık satır sonlu dosyalar salt okunur açılır.
  Arama, kaynak denetimi, test, hata ayıklama ve ajan bu kipte deneme projesine yönlendirir.

Kipler arasında geçişte her kipin sekmeleri, panelleri ve taslakları ayrı saklanır. Monaco
modelleri ayrı adres alanlarında tutulur (`file:///__yerel/…`), bu yüzden aynı yol iki kipte
karışmaz. **Model ve gizlilik** penceresi yerel/hibrit profili, açık izinli Anthropic anahtarını
ve son projeleri yönetir; anahtar yalnızca parola alanında durur, HTML’e yazılmaz ve ana süreçte
işletim sisteminin güvenli deposunda saklanır.

## Demo durumları

`?durum=N` adresi, taslaktaki karşılaştırma durumlarından birini hazırlar. Aynı liste
**Yardım → Demo durumları** menüsündedir.

| N | Durum | Ne gösterir |
| --- | --- | --- |
| 1 | Açılış | Boş çalışma seti, hoş geldin kartları, ilk görev rehberi |
| 2 | Düzenleme ve kaydetme | Bölünmüş editör, kaydedilmemiş taslak, taslak üzerindeki TS2741 sorunu |
| 3 | Engelli diff | İki görevli kuyruk, korumalı `.env` ve gizli anahtar engeli |
| 4 | Onay sonrası uygulama | Uygulanan çerçeve, terminalde onaylı `npx tsc --noEmit` |
| 5 | Geri alma çakışması | Elle yapılan düzenlemeyle çakışan geri alma, zaman çizelgesi |
| 6 | Satır içi istek | Seçime istek, editör içinde öneri, onayla ve uygula |
| 7 | Hata ayıklama | Kesme noktaları, duraklatılmış oturum, değişkenler ve çağrı yığını |
| 8 | Kaynak denetimi | Hazırlanan dosyalar, commit mesajı, çalışma ağacı farkı |

`Ctrl+P` dosya bulur; `#sembol`, `:satır` ve `/komut` önekleri aynı paletten kullanılır.
`Ctrl+Shift+P` komut paletini, `Ctrl+K` seçime istek alanını açar. `Ctrl+B`, `Ctrl+J` ve `Ctrl+I`
panelleri açıp kapatır. `Ctrl+Enter` seçili grubu onaylar, `Ctrl+Shift+Enter` onaylı yamayı uygular.

## Kod düzeni

| Dosya | Görev |
| --- | --- |
| `src/main.ts` | Uygulama durumu, komutlar, klavye, DOM eşitleme ve demo durumları |
| `src/engine.ts` | Bellek içi çalışma alanı: görevler, onay, geri alma, git, test, terminal, hata ayıklama |
| `src/monaco.ts` | Monaco editörleri, tema, TypeScript tanılamaları, çerçeve katmanı, satır içi bölge |
| `src/views.ts`, `src/agent-views.ts`, `src/workspace-views.ts` | Başlık, yan panel, editör başlıkları, ajan paneli, alt panel ve özel sekmeler |
| `src/decorations.ts` | Önerilen/uygulanan çerçeveler, git satır işaretleri |
| `src/palette.ts` | Menüler, komutlar, kısayollar, `/` kısa adları ve palet öğeleri |
| `src/desktop.ts`, `src/desktop-views.ts` | Masaüstü köprüsü, yerel dosyalar, kurulum; karşılama, gezgin ve pencereler |
| `src/vision.ts` | Vizyon katmanı sekmesi (MVP dışı dört örnek) |
| `src/core/` | Ortak mantık: plan, yama, geçmiş, güvenlik, proje dosyaları, yerel dosya durumu |
| `v3.css` | Tasarım belirteçleri (koyu/açık) ve ortak sınıflar |

## Taslaktan bilinçli farklar

- Tanılamalar taslaktaki basit çözümleyici yerine Monaco’nun TypeScript denetiminden gelir; sık
  görülen hata kodları Türkçeye çevrilir. Monaco ek uyarılar (ör. kullanılmayan değişken) gösterebilir.
- Üzerine gelme, tanım önizleme ve otomatik tamamlama pencereleri Monaco’nundur.
- Ekran okuyucu modu Monaco’nun erişilebilirlik desteğini açar; satır içi öneriler Monaco’nun
  `inlineSuggest` ayarıdır.
- Satır içi istekteki tip önizlemesi sezgiseldir; tam derleme yapmaz.
- Minimap Monaco’nun kendi haritasıdır.

## Doğrulama

```powershell
npx playwright install chromium
npm run typecheck:demo-v2
npm run test:demo-v2:unit
npm run test:demo-v2
npm run build:demo-v2
```

Tarayıcı testleri (`tests/demo-v2`) çevrimdışı açılışı, panel kısayollarını ve temayı, dosya bulucuyu,
taslak tanılamalarını, sekiz demo durumunun hatasız açılmasını, dar pencerede çekmece düzenini,
engel → inceleme → onay → uygulama → geri alma döngüsünü, önerilen/uygulanan çerçeveleri, geri alma
çakışmasını, satır içi isteği ve hata ayıklayıcıyı kapsar. Motor testleri onay kapsamı, korumalı
içerik ve son on uygulama sınırı gibi kuralları doğrudan doğrular.

[V3 kabul matrisi](../docs/evidence/V3-ACCEPTANCE.md) sekiz senaryonun beklenen sonuçlarını, ekip
geçerleme adımlarını ve kanıt kayıtlarını içerir. [MVP raporu](../docs/evidence/V3-MVP-VV.md) ilk
çalışma ağacındaki sonuçları ve önceliklendirilmiş bulguları kaydeder.
