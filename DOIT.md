
### 5. AI Vision Eye (`tools/gui-tester --vision-critique` & `--ai-vision`)
- **Livello 1 — Critica Visiva & Diagnosi Automatica Locale (`--vision-critique`, 100% offline, < 50 ms):**
  - Estende `PngVisualReasoner` per produrre da ogni screenshot renderizzato un referto strutturato JSON (`target/gui_audit/<plugin>_critique.json`) con mappa semantica dei bounding box reali (`MAIN` e `+ ADV`, `1x` e `2x`), distanza minima etichetta-ghiera, centratura perno/tacche SVG, fill-ratio e confronto **SSIM / Pixel-Diff** tra `blueprint.html` sorgente e render nativo `femtovg`.
  - Genera l'immagine diagnostica unificata `target/gui_audit/<plugin>_vision.png` (side-by-side: render reale `1x` | render reale `2x` | overlay X-Ray con box verdi/gialli/rossi).
- **Livello 2 — Occhio Multimodale VLM (`--ai-vision`, Ollama locale `qwen2.5vl`/`llava` o API opzionale):**
  - Analizza `target/gui_audit/<plugin>_vision.png` con una rubrica fissa da art director audio (realismo materico PNG su pannello, leggibilità serigrafie, gerarchia visiva, allineamento perni/tacche/ago VU, assenza artefatti) restituendo `score` (`1..10`), `passed: score >= 8` e `issues: [{widget, problem, css_fix_hint}]` azionabili direttamente sul `blueprint.html`.

---

## T18 — Pipeline GUI "HTML5 + CSS + SVG Blueprint → Rendering Nativo PNG/Vettoriale" + AI Vision Eye
**Obiettivo:** Progettare le GUI in HTML5/CSS/SVG (veloce e preciso per l'AI, verificabile subito nel browser) e compilarle nel motore nativo `femtovg` + `cosmic-text` + PNG reali (`assets/hardware_skins/`, `assets/wa_skin/`), senza WebView nel binario `.clap`.

### 1. Libreria Condivisa & Blueprint HTML5/CSS/SVG (`gui_blueprints/shared/` + `plugins/<nome>/blueprint.html`)
- **`studio_tokens.css` & Simboli SVG (`rack_screw.svg`, `scale_11_ticks.svg`, `vu_scale_arc.svg`, `led_bezel.svg`):** griglia `8 px`, margini viti rack `36 px`, gerarchia controlli (`Hero 76..88 px`, `Secondary 52..60 px`, `Micro 40 px`), palette famiglie (`Analog-Vibe`, `Digital-Vibe Wa/Wabi-Sabi`, `Bauhaus`).
- **Attributi Semantici (`data-param`, `data-asset`, `data-role`, `data-page`):** layering fisico con pannello PNG reale → serigrafie e scale SVG nitide a `1x`/`2x` → PNG scontornati rotanti con ombra portata fissa a `135°` → lancette VU e LED animati, più micro-patina deterministica (`aging: 0.0..1.0`).

### 2. Compilatore Automatico (`tools/gui-tester --compile-blueprint`)
- Traduce `plugins/<nome>/blueprint.html` in `plugins/<nome>/gui_layout.json` e rasterizza lo strato serigrafico SVG a `2x`, verificando `0` collisioni, copertura `100%` parametri CLAP e gate `gui-tester` (`1x` + `2x`).

### 3. AI Vision Eye (`tools/gui-tester --vision-critique` & `--ai-vision`)
- **Livello 1 (`--vision-critique`, 100% offline):** genera `target/gui_audit/<plugin>_critique.json` (bounding box reali, distanza etichetta-ghiera, centratura perno/tacche, fill-ratio, SSIM/Pixel-Diff vs blueprint) e `target/gui_audit/<plugin>_vision.png` (`1x` | `2x` | X-Ray Overlay).
- **Livello 2 (`--ai-vision`, VLM locale Ollama o API opzionale):** valuta `target/gui_audit/<plugin>_vision.png` (`score 1..10`, `passed: score >= 8`) con fix hint azionabili direttamente sul `blueprint.html`.

### 4. Rollout Incrementale
- **Pilota 1:** `greg_fet_comp` (1176 FET — telaio 2U, `panel_graphite_rack.png`, `knob_bakelite_skirted.png`, `vu_meter_cream.png` + serigrafie SVG) → poi rollout per famiglia mantenendo `45/45 APPROVED`.
