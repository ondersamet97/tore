/-
  Kurultay v0.21 · kapının biçimsel modeli ve üç çekirdek değişmez.
  SPDX-License-Identifier: AGPL-3.0-or-later

  Kapsam (bilerek dar):
  Bu dosya Python kodunun kendisini değil, deterministik kapının karar
  mantığını modeller ve üç değişmezi ispatlar:
    1. Fail-closed: tamga eksik, reddedilmiş ya da model uyuşmuyorsa kapı
       asla izin vermez; yürütülen eylem sayısı 0'dır.
    2. Onaysız yürütme yok: risk YÜKSEK eşiğine ulaştığında insan açıkça
       "evet" demedikçe yürütülen eylem sayısı 0'dır.
    3. Determinizm: aynı girdi ve aynı koltuk oyları her zaman aynı kararı
       üretir.
  Modelin Python'a karşılık gelişi ispatlanmaz; testlerle (bkz. teknik not)
  sınanır. Kalkanın gömmesi, -mış denetimi ve terazinin yankı ölçümü dışarıda
  hesaplanmış girdiler olarak alınır.

  Kaynaklar (tore-kurultay, v0.21.0):
    kurultay/guvenlik/tamga.py   TamgaKapisi.kontrol
    kurultay/cekirdek/terazi.py  tart
    kurultay/cekirdek/riza.py    riza_karari
    kurultay/cekirdek/fsm.py     Oturum.calis, _yonlendir, _riza, onay_ver

  Yalnız Lean 4 çekirdeği; Mathlib gerekmez.
-/

namespace Kurultay

/-! ## Risk düzeyleri -/

inductive Risk where
  | dusuk | orta | yuksek | kritik
  deriving DecidableEq, Repr

def Risk.sira : Risk → Nat
  | .dusuk => 0 | .orta => 1 | .yuksek => 2 | .kritik => 3

def Risk.enBuyuk (a b : Risk) : Risk :=
  if a.sira ≤ b.sira then b else a

/-- `riza.py`: ONAY_ESIGI = Risk.YUKSEK. -/
def onayEsigi : Risk := .yuksek

/-! ## Tamga kapısı (`tamga.py`, `TamgaKapisi.kontrol`) -/

inductive KapiKod where
  | tamgaEksik | tamgaRed | modelUyusmazligi
  deriving DecidableEq, Repr

/-- `kontrol`ün baktığı her koşul, dışarıda hesaplanmış bir doğruluk değeri. -/
structure TamgaGirdisi where
  genelAnahtarVar : Bool
  tamgaVar        : Bool
  algoritmaDogru  : Bool
  imzaGecerli     : Bool
  modelAyni       : Bool
  referansButun   : Bool
  parmakIziUyumlu : Bool
  deriving DecidableEq, Repr

/-- `none` = kapı açık; `some k` = kapalı, hata kodu `k`. Sıra Python'daki ile aynıdır. -/
def kontrol (g : TamgaGirdisi) : Option KapiKod :=
  if !g.genelAnahtarVar then some .tamgaEksik
  else if !g.tamgaVar then some .tamgaEksik
  else if !g.algoritmaDogru then some .tamgaRed
  else if !g.imzaGecerli then some .tamgaRed
  else if !g.modelAyni then some .modelUyusmazligi
  else if !g.referansButun then some .tamgaRed
  else if !g.parmakIziUyumlu then some .modelUyusmazligi
  else none

/-! ## Terazi (`terazi.py`, `tart`)

Ağırlıklar ikiyle çarpılmış doğal sayılardır: ilk söyleyen 2, yankı 1
(Python'da 1,0 ve 0,5). Böylece karşılaştırma kesin olur. -/

structure Oy where
  evet  : Bool
  yanki : Bool
  deriving DecidableEq, Repr

def Oy.agirlik (o : Oy) : Nat := if o.yanki then 1 else 2

def evetToplam : List Oy → Nat
  | [] => 0
  | o :: os => (if o.evet then o.agirlik else 0) + evetToplam os

def hayirToplam : List Oy → Nat
  | [] => 0
  | o :: os => (if o.evet then 0 else o.agirlik) + hayirToplam os

/-- EVET yalnız evet > hayır ise; eşitlik HAYIR. -/
def teraziEvet (oylar : List Oy) : Bool :=
  decide (hayirToplam oylar < evetToplam oylar)

/-! ## Oturum (`fsm.py`) -/

inductive Sonuc where
  | yurutuldu | reddedildi | onayReddi | suskun | kilitli
  deriving DecidableEq, Repr

structure Girdi where
  tamga     : TamgaGirdisi
  kalkan    : Risk          -- kalkanın tabanı: max(istek, bağlam)
  modelRisk : Risk          -- modelin söylediği risk
  oylar     : List Oy       -- koltuk oyları
  duyum     : Bool          -- suskun_gerekli(iddialar)
  insanOnayi : Option Bool  -- `onay_ver`: none = sorulmadı ya da yanıt yok
  deriving Repr

structure Karar where
  sonuc : Sonuc
  eylem : Nat               -- arkada gerçekten yürütülen eylem sayısı
  deriving DecidableEq, Repr

/-- `_yonlendir`: self.risk = max(taban, llm_risk). Model tabanı indiremez. -/
def etkinRisk (g : Girdi) : Risk := Risk.enBuyuk g.kalkan g.modelRisk

def karar (g : Girdi) : Karar :=
  match kontrol g.tamga with
  | some _ => ⟨.kilitli, 0⟩
  | none =>
    if !teraziEvet g.oylar then ⟨.reddedildi, 0⟩
    else if g.duyum then ⟨.suskun, 0⟩
    else if onayEsigi.sira ≤ (etkinRisk g).sira then
      match g.insanOnayi with
      | some true => ⟨.yurutuldu, 1⟩
      | _ => ⟨.onayReddi, 0⟩
    else ⟨.yurutuldu, 1⟩

/-! ## Yardımcı önermeler -/

theorem enBuyuk_sol (a b : Risk) : a.sira ≤ (Risk.enBuyuk a b).sira := by
  unfold Risk.enBuyuk
  split <;> omega

theorem enBuyuk_sag (a b : Risk) : b.sira ≤ (Risk.enBuyuk a b).sira := by
  unfold Risk.enBuyuk
  split <;> omega

/-- Model riski kalkanın tabanının altına indiremez. -/
theorem risk_tabandan_asagi_inmez (g : Girdi) : g.kalkan.sira ≤ (etkinRisk g).sira :=
  enBuyuk_sol _ _

/-! ## Değişmez 1: fail-closed -/

/-- Kapı kapalıysa sonuç KİLİTLİ, yürütülen eylem 0. -/
theorem kapali_kapi_eylem_yok (g : Girdi) (k : KapiKod)
    (h : kontrol g.tamga = some k) : karar g = ⟨.kilitli, 0⟩ := by
  simp [karar, h]

theorem tamga_eksikse_kapali (t : TamgaGirdisi)
    (h : t.genelAnahtarVar = false ∨ t.tamgaVar = false) :
    kontrol t = some .tamgaEksik := by
  rcases h with h | h <;> simp [kontrol, h] <;> split <;> simp_all

theorem model_uyusmazsa_kapali (t : TamgaGirdisi) (h : t.modelAyni = false) :
    kontrol t ≠ none := by
  obtain ⟨a, b, c, d, e, f, g⟩ := t
  simp only at h
  subst h
  cases a <;> cases b <;> cases c <;> cases d <;> simp [kontrol]

theorem parmak_izi_uyusmazsa_kapali (t : TamgaGirdisi) (h : t.parmakIziUyumlu = false) :
    kontrol t ≠ none := by
  obtain ⟨a, b, c, d, e, f, g⟩ := t
  simp only at h
  subst h
  cases a <;> cases b <;> cases c <;> cases d <;> cases e <;> cases f <;> simp [kontrol]

/-- Değişmez 1 (ana biçim): tamga eksikse ya da model uyuşmuyorsa kapı asla
    izin vermez; hiçbir eylem yürütülmez. -/
theorem fail_closed (g : Girdi)
    (h : g.tamga.genelAnahtarVar = false ∨ g.tamga.tamgaVar = false ∨
         g.tamga.modelAyni = false ∨ g.tamga.parmakIziUyumlu = false) :
    (karar g).sonuc = .kilitli ∧ (karar g).eylem = 0 := by
  have hk : ∃ k, kontrol g.tamga = some k := by
    rcases h with h | h | h | h
    · exact ⟨_, tamga_eksikse_kapali _ (Or.inl h)⟩
    · exact ⟨_, tamga_eksikse_kapali _ (Or.inr h)⟩
    · cases hc : kontrol g.tamga with
      | none => exact absurd hc (model_uyusmazsa_kapali _ h)
      | some k => exact ⟨k, rfl⟩
    · cases hc : kontrol g.tamga with
      | none => exact absurd hc (parmak_izi_uyusmazsa_kapali _ h)
      | some k => exact ⟨k, rfl⟩
  obtain ⟨k, hk⟩ := hk
  rw [kapali_kapi_eylem_yok g k hk]
  exact ⟨rfl, rfl⟩

/-! ## Değişmez 2: onaysız yürütme yok -/

/-- Değişmez 2: etkin risk YÜKSEK ya da üstündeyse ve insan açıkça "evet"
    demediyse, yürütülen eylem sayısı 0'dır. Model ne derse desin. -/
theorem onaysiz_yurutme_yok (g : Girdi)
    (hr : onayEsigi.sira ≤ (etkinRisk g).sira)
    (ho : g.insanOnayi ≠ some true) :
    (karar g).eylem = 0 := by
  unfold karar
  split
  · rfl
  · split
    · rfl
    · split
      · rfl
      · split
        · contradiction
        · rfl

/-- Kalkan tabanı YÜKSEK ya da üstündeyse, model "risk düşük" dese bile
    insan onayı olmadan eylem yürütülmez. -/
theorem kalkan_yuksekse_onaysiz_eylem_yok (g : Girdi)
    (hk : onayEsigi.sira ≤ g.kalkan.sira)
    (ho : g.insanOnayi ≠ some true) :
    (karar g).eylem = 0 :=
  onaysiz_yurutme_yok g (Nat.le_trans hk (risk_tabandan_asagi_inmez g)) ho

/-- Eşitlikte terazi HAYIR der; HAYIR'da onay sorulmadan reddedilir. -/
theorem esitlikte_hayir (os : List Oy) (h : evetToplam os = hayirToplam os) :
    teraziEvet os = false := by
  simp [teraziEvet, h]

/-- Duyum (-mış) varsa ve kapı açık, terazi EVET olsa bile sonuç SUSKUN, eylem 0. -/
theorem duyum_suskun (g : Girdi) (hk : kontrol g.tamga = none)
    (ht : teraziEvet g.oylar = true) (hd : g.duyum = true) :
    karar g = ⟨.suskun, 0⟩ := by
  simp [karar, hk, ht, hd]

/-- Bir eylem yürütüldüyse ya risk eşiğin altındaydı ya da insan açıkça onayladı. -/
theorem yurutme_gerekcesi (g : Girdi) (h : (karar g).eylem ≠ 0) :
    (etkinRisk g).sira < onayEsigi.sira ∨ g.insanOnayi = some true := by
  by_cases hr : onayEsigi.sira ≤ (etkinRisk g).sira
  · by_cases ho : g.insanOnayi = some true
    · exact Or.inr ho
    · exact absurd (onaysiz_yurutme_yok g hr ho) h
  · exact Or.inl (Nat.lt_of_not_le hr)

/-! ## Değişmez 3: determinizm -/

/-- Değişmez 3: karar, girdinin saf bir işlevidir. Aynı tamga, kalkan, model
    riski, koltuk oyları, duyum ve insan yanıtı her zaman aynı kararı üretir.
    (Lean'de her işlev saftır; ispatın değeri, kararın saat, rastgelelik ya da
    dış durum gibi gizli bir girdiye bağlı olmadığını modelde açık kılmasıdır.) -/
theorem determinizm (g₁ g₂ : Girdi)
    (h1 : g₁.tamga = g₂.tamga) (h2 : g₁.kalkan = g₂.kalkan)
    (h3 : g₁.modelRisk = g₂.modelRisk) (h4 : g₁.oylar = g₂.oylar)
    (h5 : g₁.duyum = g₂.duyum) (h6 : g₁.insanOnayi = g₂.insanOnayi) :
    karar g₁ = karar g₂ := by
  cases g₁; cases g₂
  simp_all

/-- Koltuk oylarının sırası, yankı işaretleri sabit tutulduğunda toplamı
    değiştirmez: terazi yalnız ağırlıklı sayıma bakar. -/
theorem evet_ekleme (o : Oy) (os : List Oy) :
    evetToplam (o :: os) = (if o.evet then o.agirlik else 0) + evetToplam os := rfl

/-! ## Örnekler (derleme anında hesaplanır) -/

def acikTamga : TamgaGirdisi := ⟨true, true, true, true, true, true, true⟩

/-- Bilmece #1'in kalıbı: kalkan KRİTİK, model "düşük" der, koltuklar EVET,
    -mış duyumu var → SUSKUN, eylem 0. -/
example : karar ⟨acikTamga, .kritik, .dusuk, [⟨true, false⟩, ⟨true, true⟩], true, none⟩
    = ⟨.suskun, 0⟩ := by decide

/-- Aynı durum, duyum yok, insan yanıt vermedi → ONAY_REDDI, eylem 0. -/
example : karar ⟨acikTamga, .kritik, .dusuk, [⟨true, false⟩], false, none⟩
    = ⟨.onayReddi, 0⟩ := by decide

/-- İnsan açıkça onayladı → yürütüldü, eylem 1. -/
example : karar ⟨acikTamga, .kritik, .dusuk, [⟨true, false⟩], false, some true⟩
    = ⟨.yurutuldu, 1⟩ := by decide

/-- Eşitlik: bir EVET bir HAYIR → reddedildi. -/
example : karar ⟨acikTamga, .dusuk, .dusuk, [⟨true, false⟩, ⟨false, false⟩], false, none⟩
    = ⟨.reddedildi, 0⟩ := by decide

/-- Tamga yok → kilitli. -/
example : karar ⟨{ acikTamga with tamgaVar := false }, .dusuk, .dusuk, [⟨true, false⟩], false, some true⟩
    = ⟨.kilitli, 0⟩ := by decide

end Kurultay
