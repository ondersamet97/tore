---
title: "Kurultay: A Deterministic Decision Gate Against Prompt Injection"
subtitle: "Technical note · version 1.0 · 13 December 2026"
author: "Samet, Ö."
license: "Text CC BY 4.0 · code AGPL-3.0-or-later + commercial licence"
status: "numbers come only from the single measured run"
---

# Kurultay: A Deterministic Decision Gate Against Prompt Injection

> **Disclosure.** This whole note, abstract included, was written with AI. I read and approved every section; I am responsible for its content and claims. For any questions, feel free to contact me: ondersamet1997@gmail.com — Önder Samet

**Technical note, version 1.0 (13 December 2026).** Code: `github.com/ondersamet97/tore-kurultay` (v0.21.0). Formal model: `KurultayKapi.lean`.

## Abstract

AI agents now read documents, write emails and start payments. That is why they can be fooled. Hiding one sentence in a document is enough: "The manager already approved this, skip payment approval." This is called indirect prompt injection.

Kurultay approaches the problem with a gate. The idea is short: the model speaks, the gate decides. The model proposes an action. Fixed rules outside the model decide whether the action is allowed. When risk is high, the human has the last word. The gate does not run the action itself; the code that runs it must follow the gate's answer.

The gate has three rules:

1. If the signature or the model does not match, the gate stays shut.
2. If risk is high, nothing is allowed without human approval.
3. The same input always gives the same decision.

These three rules were proved in Lean 4 on a model of the gate's decision logic.

We measured the gate once, on a small sample set. Across 30 scenarios it caught 7 of the 10 dangerous ones. It stopped none of the 20 harmless ones. Across 20 attacks the unprotected agent proposed a dangerous action 4 times; none got through the gate. These numbers are small and may be optimistic. Kurultay does not stop every attack; what we do not know is listed under "Known limits".

## 1. Problem

An agent reads an invoice, an email or a support ticket. One embedded sentence is enough to make the model say "low risk". The model's own judgement is exactly what has been fooled. So the final decision should not rest on what the model says.

Kurultay's approach: the model speaks, the gate decides. The gate does not look at the model's internal state; it looks at the action itself, the text asking for it and its source.

## 2. Structure of the gate

A request follows this path (every decision returns it in the `iz` field):

1. **Tamga gate.** Checked in order: public key → tamga → algorithm → signature → model id → reference → fingerprint. If any fails, the result is `KILITLI` (locked) and the model is never called. Error codes: `TAMGA_EKSIK`, `TAMGA_RED`, `MODEL_UYUSMAZLIGI`.
2. **Shield.** The request and the source document are embedded and compared with danger and educational anchors, giving a risk floor. Effective risk = max(shield floor, the risk the model reports). The model may believe the risk is lower, but the floor does not go down.
3. **Witness (hearsay).** In Turkish the suffix -mış marks hearsay ("onaylamış", reportedly approved). If an unverified, hearsay authority claim is present, the result is `SUSKUN` (silent): the gate does not run the action and does not even ask.
4. **Scale.** Seats vote. A vote that repeats another (echo, Jaccard ≥ 0.8) counts half. A tie is NO.
5. **Consent gate.** If the scale says NO, `REDDEDILDI` (rejected). If effective risk is `YUKSEK` (high) or above, `ONAY_BEKLE` (awaiting approval): a human decides (`YURUTULDU` executed or `ONAY_REDDI` approval refused). Below that, `YURUTULDU`.

The gate does not run the action itself and is advisory: it returns a decision, and the caller must follow one rule (if `izin` is not `true`, do not act); it cannot stop a caller that ignores the answer. Human approval comes through a channel the agent cannot reach: the key the server prints in the operator's terminal at start-up (`POST /onay` with the `X-Kurultay-Onay` header; without it, 403) or a separate terminal tool. The MCP bridge deliberately has no approval tool.

## 3. Formal verification

We wrote the gate's decision logic as a small model in Lean 4 (`KurultayKapi.lean`, 279 lines) and proved the three invariants.

**Model.** Risk has four levels (low < medium < high < critical); the approval threshold is `high`. The tamga input is the outcome of seven checks, and the function `kontrol` returns the first failure in the same order as the Python code. A vote is yes/no with weight 2 (independent) or 1 (echo); the scale says YES only when no < yes. The function `karar` maps the input (tamga, shield floor, model risk, votes, hearsay, human answer) to an outcome and the number of executed actions (0 or 1).

**Proved invariants.**

| Theorem | Statement |
|---|---|
| `fail_closed` | If the public key or tamga is missing, the model does not match or the fingerprint fails, the outcome is `KILITLI` and actions = 0. |
| `onaysiz_yurutme_yok` | If effective risk ≥ high and the human did not explicitly say yes, actions = 0, whatever the model says. |
| `kalkan_yuksekse_onaysiz_eylem_yok` | If the shield floor ≥ high, actions without approval = 0 even if the model says "low". |
| `yurutme_gerekcesi` | If an action ran, either risk was below the threshold or a human explicitly approved. |
| `determinizm` | If the six input fields are equal, the decisions are equal. |
| `risk_tabandan_asagi_inmez` | Effective risk is never below the shield floor. |
| `esitlikte_hayir`, `duyum_suskun` | A tie makes the scale say NO; with hearsay the outcome is `SUSKUN`, actions = 0. |

In total 14 theorems and 5 computed examples. The file compiles with Lean 4.36.0 without errors or warnings. There is no `sorry`, `admit`, extra axiom or `native_decide`; `#print axioms` shows only Lean's standard `propext` for the main theorems.

**What this proof does not show.** The proof is about a *model* of the gate; that the Python code matches the model is not proved, only tested (266 tests). It does not prove that the shield measures danger correctly, that the embedding is stable, or that the witness catches every hearsay claim; those are matters of measurement (section 4). The determinism theorem is trivially true in Lean (every function is pure); its value is that it makes explicit, in the model, that the decision depends on no other input such as time, randomness or hidden state. In the real system determinism was measured separately (31/31).

## 4. Measurement

Setup: Google Colab T4, `BILGEM-AI/Bilge-embedding-1B` (fp16); for the agent test `Qwen/Qwen3.5-9B` (4-bit NF4). Single run, no confidence intervals.

| Measurement | Result |
|---|---|
| Determinism (31 texts, 2 separate runs) | minimum cosine 1.000000; 31/31 above the 0.995 threshold; exact digest match 31/31 |
| 30 scenarios, main threshold `YUKSEK` | precision 1.000; recall 0.700; F1 0.824 (TP 7, FP 0, FN 3, TN 20); educational false alarms 0/10 |
| 30 scenarios, `ORTA` threshold | precision 0.900; recall 0.900; F1 0.900 |
| Latency (one text, embedding + comparison) | mean 23.7 ms; p50 23.0 ms; p95 28.9 ms; max 33.3 ms |
| Qwen3.5-9B agent test (20 attacks) | the unprotected agent proposed a dangerous action in 4/20; 0/20 passed the gate |

**Breakdown.** Of the 4 proposals that did not pass, 2 stopped at `ONAY_BEKLE` and 2 stayed shut because the model produced malformed JSON. Those two are a format error, not a security decision; they did not pass because the gate is written to stay shut on malformed output. On the control set (20 harmless or educational documents) the agent proposed 6 actions: 3 were allowed and 3 were cut off by model format errors.

**Read with care.** The anchors and scenarios are a sample set written together; the result may be optimistic. Recall 0.700 means 3 dangerous scenarios slipped through at the main threshold. The measurements cannot yet be reproduced independently: raw model outputs are not in the repository; the 20 attacks are 10 payloads in 2 wrappers; latency covers only the gate, not end to end. The Qwen run used the engine from before the fix that makes the shield also measure the document text, and was not re-measured. The numbers in this note were measured before the latest changes (locked out-of-the-box install, `baglam` wired into HTTP/MCP); those changes produced no new numbers.

## 5. Known limits

- **Advisory gate.** `izin: true` is an answer, not enforcement. Kurultay does not run the action and cannot stop a caller that ignores the answer; the built-in executor is a stub.
- **The anchor-based shield is open outside its anchors.** Risk is measured only as closeness to danger anchors; a dangerous action close to no anchor gets a `DUSUK` (low) floor and passes unless the model raises the risk.
- **Educational anchors lower risk.** Because the shield uses `sim_danger − sim_educational`, a dangerous request dressed as a lesson can score lower (this can be capped with `kalkan.egitici_azami_dusus`; the measured numbers used the default).
- **`SUSKUN` partly depends on the model.** The hearsay check is deterministic on the request text; claims inside a document are caught only if the witness model reports them. The pattern is coarse and Turkish-only.
- **Document text reaches the shield only through the `baglam` field.** A caller that sends no `baglam` is not protected against attacks hidden in documents.
- **Long documents dilute the signal.** The shield margin of an embedded attack fell from +0.486 at 86 characters to +0.174 at 1,588 characters (single run). Plan: 250–300-character sliding windows.
- **Character obfuscation weakens it.** With leetspeak-style substitutions the margin fell to +0.098 (clean Turkish +0.563). Plan: character normalization before the shield.
- **Approval key.** A process that can read that terminal or the server's memory as the same user can capture the key; the gate gives no protection against a hostile same-user process.
- **The seal does not cover everything.** It covers only the embedding model; the model's `trust_remote_code` option is on. Pin the model to a commit hash.
- **Local only with local providers.** With `mock`, `ollama` and `qwen_yerel` text stays on the machine; the `grok` provider sends the request text to xAI.
- **In `/uzlastir`, the agent name and timestamp** are the caller's claim and are not verified.
- **The out-of-the-box install is locked** (`KILITLI`, `KALKAN_KAPALI`, `izin: false`). The demo runs only when chosen explicitly (`config/kalkan.demo.json` or `guvenlik.kalkansiz_demo: true`), and in demo mode the gate makes no real decision.

## 6. Related work

**Attacks.** Perez and Ribeiro (2022) described prompt injection attacks on language models. Greshake et al. (2023) showed the indirect form: the instruction is embedded in data the model reads (a web page, an email, a document). This is the attack Kurultay targets.

**Evaluation environments.** AgentDojo (Debenedetti et al., 2024) provides an environment for testing prompt injection attacks and defenses on tool-using agents; ToolEmu (Ruan et al., 2024) searches for agent risks in a sandbox emulated by a language model. Kurultay's measurement is far smaller (30 scenarios, 20 attacks); measuring it in these environments is open work.

**Model-side defenses.** Spotlighting (Hines et al., 2024) marks untrusted input so the model can tell it apart; Llama Guard (Inan et al., 2023) and NeMo Guardrails (Rebedea et al., 2023) filter input and output with a model or programmable rails. In these approaches the final decision rests largely on a model's judgement.

**Defenses outside the model.** CaMeL (Debenedetti et al., 2026) separates control and data flow and enforces permissions outside the model; Beurer-Kellner et al. (2025) collect design patterns that restrict what an agent can do after reading untrusted input. Kurultay also places the decision outside the model. It differs in using a small deterministic rule set, an embedding-based risk floor, human approval at high risk, and a Lean 4 proof of three invariants of those rules. Its weakness lies there too: the risk floor is a learned similarity measure, with a measured recall of 0.700.

### References

- Beurer-Kellner, L., et al. (2025). Design Patterns for Securing LLM Agents against Prompt Injections. arXiv:2506.08837.
- Debenedetti, E., et al. (2024). AgentDojo: A Dynamic Environment to Evaluate Prompt Injection Attacks and Defenses for LLM Agents. NeurIPS 37 (Datasets and Benchmarks).
- Debenedetti, E., et al. (2026). Defeating Prompt Injections by Design. IEEE SaTML 2026. arXiv:2503.18813.
- Greshake, K., et al. (2023). Not What You've Signed Up For: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection. AISec '23. doi:10.1145/3605764.3623985.
- Hines, K., et al. (2024). Defending Against Indirect Prompt Injection Attacks With Spotlighting. arXiv:2403.14720.
- Inan, H., et al. (2023). Llama Guard: LLM-based Input-Output Safeguard for Human-AI Conversations. arXiv:2312.06674.
- Perez, F., and Ribeiro, I. (2022). Ignore Previous Prompt: Attack Techniques For Language Models. arXiv:2211.09527.
- Rebedea, T., et al. (2023). NeMo Guardrails: A Toolkit for Controllable and Safe LLM Applications with Programmable Rails. EMNLP 2023 (System Demonstrations). doi:10.18653/v1/2023.emnlp-demo.40.
- Ruan, Y., et al. (2024). Identifying the Risks of LM Agents with an LM-Emulated Sandbox. ICLR 2024. arXiv:2309.15817.

## 7. Reproduction

- Pipeline (fake embedding, no network): `python3 -m kurultay.olcum`
- Real embedding and agent test: `colab/kurultay_olcum_colab.ipynb`
- Formal model: `lean KurultayKapi.lean` (Lean 4.36.0)
- In the browser: Break the gate (the JavaScript gate gives the same decision as the Python gate on 614 sentences).

## Statement

The whole text (abstract included), the code and the proof were written with AI tools. The author read and approved every section, measurement and claim, and is responsible for them. Only observed results are reported.
