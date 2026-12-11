# töre 0.20.0 — kaynak ve lisans bildirimi

Bu yerel çekirdek, töre 0.6 Rust sunucusu, Markdown arşivi, kaynak/sürüm geçmişi ve paylaşım önizlemesi temel alınarak geliştirilmiştir. 0.12.1 sürümünden itibaren bu depodaki özgün kod **GNU Affero General Public License, sürüm 3 (AGPL-3.0-only)** ile sunulur; tam metin LICENSE dosyasındadır ve değiştirilmemiştir. AGPL koşullarına uymak istemeyenler için ayrı bir ticari lisans sahibinden alınabilir; bkz. COMMERCIAL-LICENSE.md. Konuşma içeriği ve kullanıcı verisi bu yazılım lisansına otomatik olarak girmez.

Copyright (C) 2026 töre geliştiricileri (the töre authors)

Lisans geçmişi: 0.11.0-rc.3 ve önceki sürümler AGPL-3.0-only kapsamında hazırlanmış, yayımlanmamıştı. 0.11.0-rc.4 ve kamuya yayımlanan 0.12.0, PolyForm Noncommercial License 1.0.0 ile sunuldu. 0.12.1 ile AGPL-3.0-only lisansına dönüldü. Değişiklik, önceki sürümler için o sürümlerin lisansıyla verilmiş hakları geriye dönük kaldırmaz.

Üçüncü taraf lisansları korunmuştur: `licenses/`, `vendor/` ve `local-reader/vendor/` içindeki atıflar; Rust bağımlılıkları `server/Cargo.lock`, `core/Cargo.lock`; tarayıcı/test bağımlılıkları `local-reader/package-lock.json`. Marked ve DOMPurify kendi lisansları altında kalır. Eski WASM çekirdek paketleri mevcut uyumluluk varlıklarıdır; 0.7 konuşma özellikleri Rust sunucusundadır.

Bu bir lisans uygunluk sertifikası ya da hukuki görüş değildir. Dağıtım paketinin tam bağımlılık lisans envanteri `licenses/` altında ve `docs/THIRD-PARTY-NOTICES.md` içinde tutulur.

0.10 kimlik doğrulamasında `jsonwebtoken` 9.3.1 (MIT) kullanılır; lisansı `licenses/rust/jsonwebtoken-9.3.1/` altındadır. OpenAI DevKit kodu veya abonelik/CLI oturum kayıtları bu uygulamaya alınmamıştır. Resmî SIWC protokolü bağımsız uygulanmıştır.

Kişilik testinin (`/kisilik`) maddeleri International Personality Item Pool'dan (ipip.ori.org) alınmıştır: IPIP-NEO-120, Johnson (2014). IPIP maddeleri ve ölçekleri kamu malıdır. Türkçe maddelerin 120'si de töre'nin İngilizce özgün metinden yaptığı taslak çeviridir ve bu depodaki diğer metinlerle aynı lisansa tabidir; başka bir çeviriden alınmış madde yoktur.

Yazı tipi: Literata (Copyright 2017 The Literata Project Authors), SIL Open Font License 1.1 ile; `web/literata.woff` Latin ve Türkçe harflere indirgenmiş kopyadır, lisans metni `licenses/fonts/Literata-OFL.txt` dosyasındadır.
