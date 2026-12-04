# Agentic IDE V3 MVP doğrulama ve geçerleme

4 Aralık 2026. Kapsam `design-v2` tarayıcı demosu ve doğrudan kullandığı ortak modüller. Başlangıç `47eb11c` ve oturum başında mevcut olan yerel V3 değişiklikleri. Ortam Windows 10 Pro 19045, Node 24.13.1, npm 11.8.0 ve Playwright Chromium.

## Başlangıç koşusu

| Kontrol | Sonuç | Gözlem |
| --- | --- | --- |
| Üretim derlemesi ve mevcut Playwright paketi | PASS | 10/10. Açılış, dosya bulma, TS2741 tanılaması, 8 demo durumunun açılması, tema, kısayollar ve dar panel düzeni çalıştı. Engel, yeni diff, onay, uygulama ve geri alma döngüsü geçti. Satır içi istek ve debugger ilerlemesi de geçti. |
| TypeScript, V3 lint ve V3 format | PASS | V3 kaynakları ve başlangıçtaki iki Playwright dosyası denetlendi. |
| Birden çok sentetik gizli değerin aynı satırda maskelenmesi | FAIL | Sağlayıcı biçimindeki değer maskelenince ikinci maskeleme adımı atlanıyordu. Yeni regresyon kontrolü mevcut davranışta başarısız oldu. |
| Tam senaryo ve motor kapsaması | NOT RUN | Başlangıç paketi birkaç durumun yalnız açılışını denetliyordu. Test öncelikleri onay geçersizleşmesi, rehber, çalışma seti, Q&A, Git, Terminal, debugger ve çakışmadan kurtarma. |
| Gerçek ekran okuyucu ve ekip oturumu | NOT RUN | Ayrı gözlem kayıtları [V3 kabul matrisinde](V3-ACCEPTANCE.md) tutulur. |

```powershell
npm run typecheck
npm run test:demo-v2 -- v3-shell.e2e.ts v3-task-flow.e2e.ts
```

Başlangıç tarayıcı kanıtı [kabuk](../../tests/demo-v2/v3-shell.e2e.ts) ve [görev akışı](../../tests/demo-v2/v3-task-flow.e2e.ts) vakalarına bağlı. İki test dosyası 27,5 saniyede tamamlandı. Vite, CommonJS yapılandırması ve büyük derleme parçaları için uyarı verdi. Chromium koşusu başarı koduyla tamamlandı.

## Önceliklendirilmiş bulgular

| Öncelik | Açık | Takip |
| --- | --- | --- |
| Yüksek | Aynı satırdaki karma sentetik gizli değerlerin maskelenmesi | V3 tamamlanma aşamasında düzeltildi. [Motor regresyonu](../../tests/demo-v2/v3-engine.test.ts) sağlayıcı önekinin ve olağan metnin korunduğunu da kontrol ediyor. |
| Yüksek | Onay sınırı ve geçersizleşme, kapsamlı geri alma ve çakışma kurtarma kanıtı | V3 motor ve tarayıcı kabul paketine eklendi. |
| Orta | Rehber, editör sınırı, simüle araçlar ve tüm oturum boyunca dış ağ gözlemi | V3 tarayıcı kabul paketine eklendi. |
| Orta | Odak, ekran okuyucu ve görsel referans karşılaştırması | Klavye ve canlı bölge davranışları için tarayıcı kanıtı, ekran okuyucu ve görsel inceleme için ayrı kabul kaydı. |

V3 tamamlanma aşamasının sonuçları ve tekrar adımları [V3 kabul matrisinde](V3-ACCEPTANCE.md) yer alıyor.
