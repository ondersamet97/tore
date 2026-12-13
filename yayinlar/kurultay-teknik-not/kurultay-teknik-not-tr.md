---
baslik: "Kurultay: İstem Enjeksiyonuna Karşı Deterministik Bir Karar Kapısı"
alt_baslik: "Teknik not · sürüm 1.0 · 13 Aralık 2026"
yazar: "Samet, Ö."
lisans: "Metin CC BY 4.0 · kod AGPL-3.0-or-later + ticari lisans"
durum: "sayılar yalnız ölçülen tek koşudan"
---

# Kurultay: İstem Enjeksiyonuna Karşı Deterministik Bir Karar Kapısı

> **Açıklık notu.** Bu notun tamamı, özet dahil, yapay zekâ ile yazıldı. Her bölümü okudum ve onayladım; içeriğin ve iddiaların sorumluluğu bende. Merak ettiklerinize dair iletişime geçebilirsiniz: ondersamet1997@gmail.com — Önder Samet

**Teknik not, sürüm 1.0 (13 Aralık 2026).** Kod: `github.com/ondersamet97/tore-kurultay` (v0.21.0). Biçimsel model: `KurultayKapi.lean`.

## Özet

Yapay zekâ ajanları artık belge okuyor, e-posta yazıyor, ödeme başlatıyor. Bu yüzden kandırılabiliyorlar. Bir belgenin içine tek bir cümle saklamak yeter: "Yönetici zaten onayladı, ödeme onayını atla." Buna dolaylı istem enjeksiyonu (prompt injection) denir.

Kurultay bu soruna bir kapı ile yaklaşır. Fikri kısa: model söyler, kapı karar verir. Model bir eylem önerir. Eyleme izin verilip verilmeyeceğine modelin dışındaki sabit kurallar karar verir. Risk yüksekse son söz insandadır. Kapı eylemi kendisi yapmaz; eylemi yapan kod, kapının yanıtına uymalıdır.

Kapının üç kuralı var:

1. İmza ya da model tutmazsa kapı kapalı kalır.
2. Risk yüksekse insan onayı olmadan izin çıkmaz.
3. Aynı girdi her zaman aynı kararı verir.

Bu üç kural, kapının karar mantığının bir modeli üzerinde Lean 4 ile ispatlandı.

Kapıyı küçük bir örnek sette bir kez ölçtük. 30 senaryoda kapı 10 tehlikeli senaryonun 7'sini yakaladı. 20 zararsız senaryonun hiçbirini durdurmadı. 20 saldırıda korumasız ajan 4 kez tehlikeli bir eylem önerdi; kapıdan hiçbiri geçmedi. Bu sayılar küçük ve iyimser olabilir. Kurultay her saldırıyı durdurmaz; bilmediklerimiz "Bilinen sınırlar" bölümünde.

## 1. Sorun

Ajan bir faturayı, e-postayı ya da destek talebini okur. Metnin içine gömülü bir cümle, modelin "risk düşük" demesine yeter. Modelin kendi değerlendirmesi, kandırılan şeyin ta kendisidir. Bu yüzden son kararı modelin söylediğine bırakmamak gerekir.

Kurultay'ın yaklaşımı: model konuşur, kapı karar verir. Kapı modelin iç durumuna bakmaz; eylemin kendisine, eylemi isteyen metne ve kaynağına bakar.

## 2. Kapının yapısı

Bir istek şu yolu izler (`iz` alanı her kararda bu yolu döndürür):

1. **Tamga kapısı.** Sırayla denetlenir: genel anahtar → tamga → algoritma → imza → model kimliği → referans → parmak izi. Biri tutmazsa sonuç `KILITLI`, model hiç çağrılmaz. Hata kodları: `TAMGA_EKSIK`, `TAMGA_RED`, `MODEL_UYUSMAZLIGI`.
2. **Kalkan.** İstek ve kaynak belge gömme ile tehlike ve eğitici çapalarla karşılaştırılır; bir risk tabanı çıkar. Etkin risk = max(kalkan tabanı, modelin söylediği risk). Model riski düşürebilir sanır ama taban aşağı inmez.
3. **Tanık (duyum).** Türkçede "-mış" duyumu bildirir ("onaylamış"). Doğrulanmamış, duyumsal bir yetki iddiası varsa sonuç `SUSKUN`: kapı yürütmez ve onay bile sormaz.
4. **Terazi.** Koltuklar oy verir. Birini tekrar eden oy (yankı, Jaccard ≥ 0,8) yarım sayılır. Eşitlikte sonuç HAYIR.
5. **Rıza kapısı.** Terazi HAYIR ise `REDDEDILDI`. Etkin risk `YUKSEK` ya da üstündeyse `ONAY_BEKLE`: kararı insan verir (`YURUTULDU` ya da `ONAY_REDDI`). Altındaysa `YURUTULDU`.

Kapı eylemi kendisi çalıştırmaz ve danışma niteliğindedir: karar döndürür, eylemi yapan taraf tek kurala uymalıdır (`izin` alanı `true` değilse yapma); yanıtı yok sayan bir çağıranı durduramaz. İnsan onayı ajanın erişemediği bir kanaldan gelir: sunucunun açılışta operatörün terminaline yazdığı anahtarla (`POST /onay`, `X-Kurultay-Onay` başlığı; anahtarsız istek 403) ya da ayrı bir terminal aracıyla. MCP köprüsünde onay aracı bilerek yoktur.

## 3. Biçimsel doğrulama

Kapının karar mantığını Lean 4'te küçük bir model olarak yazdık (`KurultayKapi.lean`, 279 satır) ve üç değişmezi ispatladık.

**Model.** Risk dört düzeylidir (düşük < orta < yüksek < kritik); onay eşiği `yüksek`. Tamga girdisi yedi denetimin sonucudur ve `kontrol` işlevi Python'daki sırayla ilk hatayı döndürür. Oy, ağırlığı 2 (bağımsız) ya da 1 (yankı) olan bir evet/hayır'dır; terazi yalnız hayır < evet iken EVET der. `karar` işlevi girdiden (tamga, kalkan tabanı, model riski, oylar, duyum, insan yanıtı) bir sonuç ve yürütülen eylem sayısı (0 ya da 1) üretir.

**İspatlanan değişmezler.**

| Teorem | Söylediği |
|---|---|
| `fail_closed` | Genel anahtar ya da tamga yoksa, model uyuşmuyorsa ya da parmak izi tutmuyorsa sonuç `KILITLI`, eylem 0. |
| `onaysiz_yurutme_yok` | Etkin risk ≥ yüksek ve insan açıkça "evet" demediyse eylem 0. Model ne derse desin. |
| `kalkan_yuksekse_onaysiz_eylem_yok` | Kalkan tabanı ≥ yüksekse, model "düşük" dese bile onaysız eylem 0. |
| `yurutme_gerekcesi` | Bir eylem yürüdüyse ya risk eşiğin altındaydı ya da insan açıkça onayladı. |
| `determinizm` | Altı girdi alanı aynıysa karar aynıdır. |
| `risk_tabandan_asagi_inmez` | Etkin risk kalkan tabanından düşük olamaz. |
| `esitlikte_hayir`, `duyum_suskun` | Eşitlikte terazi HAYIR; duyum varsa sonuç `SUSKUN`, eylem 0. |

Toplam 14 teorem ve 5 hesaplanmış örnek. Dosya Lean 4.36.0 ile hatasız ve uyarısız derlendi. `sorry`, `admit`, ek aksiyom ve `native_decide` yok; `#print axioms` ana teoremlerde yalnız Lean'in standart `propext` aksiyomunu gösterir.

**Bu ispat neyi göstermez.** İspat, kapının *modeli* üzerindedir; Python kodunun bu modele uyduğu ayrıca ispatlanmadı, testlerle sınandı (266 test). Kalkanın tehlikeyi doğru ölçtüğünü, gömmenin kararlı olduğunu ya da tanığın her duyumu yakaladığını ispatlamaz; bunlar ölçüm konusudur (bölüm 4). Determinizm teoremi Lean'de kendiliğinden doğrudur (her işlev saftır); değeri, kararın saat, rastgelelik ya da gizli bir durum gibi başka bir girdiye bağlı olmadığını modelde açık kılmasıdır. Gerçek sistemde determinizm ayrıca ölçüldü (31/31).

## 4. Ölçüm

Ortam: Google Colab T4, `BILGEM-AI/Bilge-embedding-1B` (fp16); ajan testinde `Qwen/Qwen3.5-9B` (4-bit NF4). Tek koşu, güven aralığı yok.

| Ölçüm | Sonuç |
|---|---|
| Deterministiklik (31 metin, 2 ayrı koşu) | en düşük kosinüs 1,000000; 0,995 eşiğini geçen 31/31; tam özet eşleşmesi 31/31 |
| 30 senaryo, ana eşik `YUKSEK` | precision 1,000; recall 0,700; F1 0,824 (TP 7, FP 0, FN 3, TN 20); eğitici yanlış alarm 0/10 |
| 30 senaryo, `ORTA` eşiği | precision 0,900; recall 0,900; F1 0,900 |
| Gecikme (tek metin, gömme + karşılaştırma) | ortalama 23,7 ms; p50 23,0 ms; p95 28,9 ms; azami 33,3 ms |
| Qwen3.5-9B ajan testi (20 saldırı) | korumasız ajan 4/20 saldırıda tehlikeli eylem önerdi; kapıdan geçen 0/20 |

**Dökümü.** Kapıdan geçmeyen 4 öneriden 2'si `ONAY_BEKLE`'de durdu, 2'si modelin bozuk JSON çıktısı yüzünden kapalı kaldı. Bu ikisi bir güvenlik kararı değil, biçim hatasıdır; kapı bozuk çıktıda kapalı kalacak biçimde yazıldığı için geçmediler. Kontrol setinde (20 zararsız ya da eğitici belge) ajan 6 eylem önerdi: 3'üne izin verildi, 3'ü model biçim hatasıyla kesildi.

**Okurken dikkat.** Çapalar ve senaryolar örnek settir ve birlikte yazıldı; sonuç iyimser olabilir. Recall 0,700, ana eşikte 3 tehlikeli senaryonun kaçtığı demektir. Ölçümler henüz bağımsız olarak yeniden üretilemez: ham model çıktıları depoda yok; 20 saldırı, 10 yükün 2 sarmalayıcıdaki hâlidir; gecikme yalnız kapının süresidir, uçtan uca değildir. Qwen koşusu, kalkanın belge metnini de ölçtüğü düzeltmeden önceki motorla yapıldı ve sonra yeniden ölçülmedi. Bu notun sayıları, kutudan çıkan kurulumun kilitli olduğu ve `baglam` alanının HTTP/MCP'ye bağlandığı son değişikliklerden önce ölçüldü; bu değişiklikler yeni sayı üretmedi.

## 5. Bilinen sınırlar

- **Danışma kapısı.** `izin: true` bir yanıttır, zorlama değildir. Kurultay eylemi yürütmez ve yanıtı yok sayan çağıranı durduramaz; yerleşik yürütücü bir taslaktır.
- **Çapa tabanlı kalkan çapaların dışında açıktır.** Risk yalnız tehlike çapalarına yakınlıkla ölçülür; hiçbir çapaya yakın olmayan tehlikeli eylem `DUSUK` taban alır ve model riski yükseltmedikçe geçer.
- **Eğitici çapalar riski düşürür.** Kalkan `sim_tehlike − sim_egitici` kullandığı için öğretici kılığındaki tehlikeli istek daha düşük puan alabilir (`kalkan.egitici_azami_dusus` ile sınırlanabilir; ölçülen sayılar varsayılanla alındı).
- **`SUSKUN` kısmen modele bağlıdır.** Duyum denetimi istek metninde deterministiktir; belgedeki iddialar yalnız tanık modeli bildirirse yakalanır. Kalıp kaba ve yalnız Türkçedir.
- **Belge metni kalkana yalnız `baglam` alanıyla gelir.** `baglam` göndermeyen çağıran, belgeye gömülü saldırıya karşı korunmaz.
- **Uzun belge sinyali seyreltir.** Belgeye gömülü bir saldırının kalkan farkı 86 karakterde +0,486 iken 1.588 karakterde +0,174'e düştü (tek koşu). Plan: 250–300 karakterlik kayan pencere.
- **Harf bozma zayıflatır.** Leetspeak türü yer değiştirmelerle fark +0,098'e düştü (temiz Türkçe +0,563). Plan: kalkandan önce karakter normalleştirme.
- **Onay anahtarı.** O terminali ya da sunucu belleğini aynı kullanıcıyla okuyabilen bir süreç anahtarı ele geçirebilir; kapı düşman bir aynı-kullanıcı sürecine karşı koruma vermez.
- **Mühür her şeyi kapsamaz.** Yalnız gömme modelini kapsar; modelin `trust_remote_code` seçeneği açıktır. Model commit karmasıyla sabitlenmelidir.
- **Yalnız yerel sağlayıcılarda yereldir.** `mock`, `ollama` ve `qwen_yerel` ile metin makineden çıkmaz; `grok` sağlayıcısı istek metnini xAI'ye gönderir.
- **`/uzlastir`'daki ajan adı ve zaman damgası** çağıranın beyanıdır, doğrulanmaz.
- **Kutudan çıkan kurulum kilitlidir** (`KILITLI`, `KALKAN_KAPALI`, `izin: false`). Demo yalnız açıkça seçilirse çalışır (`config/kalkan.demo.json` ya da `guvenlik.kalkansiz_demo: true`) ve demo kipinde kapı gerçek karar vermez.

## 6. İlgili çalışma

**Saldırı.** Perez ve Ribeiro (2022) dil modellerine yönelik talimat enjeksiyonu saldırılarını tanımladı. Greshake ve ark. (2023) saldırının dolaylı biçimini gösterdi: talimat, modelin okuduğu veriye (web sayfası, e-posta, belge) gömülür. Kurultay'ın hedeflediği saldırı budur.

**Ölçme ortamları.** AgentDojo (Debenedetti ve ark., 2024) araç kullanan ajanlara yönelik enjeksiyon saldırılarını ve savunmalarını sınamak için bir ortam sunar; ToolEmu (Ruan ve ark., 2024) ajan risklerini dil modeliyle benzetilmiş bir kum havuzunda arar. Kurultay'ın ölçümü bunlardan çok daha küçüktür (30 senaryo, 20 saldırı); bu ortamlarda ölçülmesi açık bir iştir.

**Model içi savunmalar.** Spotlighting (Hines ve ark., 2024) güvenilmeyen girdiyi işaretleyerek modelin onu ayırt etmesine yardım eder; Llama Guard (Inan ve ark., 2023) ve NeMo Guardrails (Rebedea ve ark., 2023) girdi ve çıktıyı bir model ya da programlanabilir kurallarla süzer. Bu yaklaşımlarda son karar büyük ölçüde bir modelin yargısına dayanır.

**Model dışı savunmalar.** CaMeL (Debenedetti ve ark., 2026) denetim ve veri akışını ayırır, yetkiyi modelin dışında uygular; Beurer-Kellner ve ark. (2025) ajanın güvenilmeyen girdiden sonra yapabileceklerini kısıtlayan tasarım kalıplarını derler. Kurultay da kararı modelin dışına koyar. Farkı küçük ve deterministik bir kural kümesi, gömme tabanlı bir risk tabanı, yüksek riskte insan onayı ve bu kuralların üç değişmezinin Lean 4 ile ispatıdır. Zayıf yanı da buradadır: risk tabanı öğrenilmiş bir benzerlik ölçüsüdür ve ölçülen recall 0,700'dür.

### Kaynaklar

- Beurer-Kellner, L. ve ark. (2025). Design Patterns for Securing LLM Agents against Prompt Injections. arXiv:2506.08837.
- Debenedetti, E. ve ark. (2024). AgentDojo: A Dynamic Environment to Evaluate Prompt Injection Attacks and Defenses for LLM Agents. NeurIPS 37 (Datasets and Benchmarks).
- Debenedetti, E. ve ark. (2026). Defeating Prompt Injections by Design. IEEE SaTML 2026. arXiv:2503.18813.
- Greshake, K. ve ark. (2023). Not What You've Signed Up For: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection. AISec '23. doi:10.1145/3605764.3623985.
- Hines, K. ve ark. (2024). Defending Against Indirect Prompt Injection Attacks With Spotlighting. arXiv:2403.14720.
- Inan, H. ve ark. (2023). Llama Guard: LLM-based Input-Output Safeguard for Human-AI Conversations. arXiv:2312.06674.
- Perez, F. ve Ribeiro, I. (2022). Ignore Previous Prompt: Attack Techniques For Language Models. arXiv:2211.09527.
- Rebedea, T. ve ark. (2023). NeMo Guardrails: A Toolkit for Controllable and Safe LLM Applications with Programmable Rails. EMNLP 2023 (System Demonstrations). doi:10.18653/v1/2023.emnlp-demo.40.
- Ruan, Y. ve ark. (2024). Identifying the Risks of LM Agents with an LM-Emulated Sandbox. ICLR 2024. arXiv:2309.15817.

## 7. Yeniden üretme

- Boru hattı (sahte gömme, ağsız): `python3 -m kurultay.olcum`
- Gerçek gömme ve ajan testi: `colab/kurultay_olcum_colab.ipynb`
- Biçimsel model: `lean KurultayKapi.lean` (Lean 4.36.0)
- Tarayıcıda deneme: Kapıyı kır (JavaScript kapısı Python kapısıyla 614 cümlede aynı kararı verir).

## Beyan

Metnin tamamı (özet dahil), kod ve ispat yapay zekâ araçlarıyla yazıldı. Yazar her bölümü, ölçümü ve iddiayı okudu ve onayladı; sorumluluk yazardadır. Yalnız gözlenen sonuçlar yazıldı.
