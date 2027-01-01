
### 5. AI Vision Eye (`tools/gui-tester --vision-critique` & `--ai-vision`)
- **Livello 1 — Critica Visiva & Diagnosi Automatica Locale (`--vision-critique`, 100% offline, < 50 ms):**
  - Estende `PngVisualReasoner` per produrre da ogni screenshot renderizzato un referto strutturato JSON (`target/gui_audit/<plugin>_critique.json`) con mappa semantica dei bounding box reali (`MAIN` e `+ ADV`, `1x` e `2x`), distanza minima etichetta-ghiera, centratura perno/tacche SVG, fill-ratio e confronto **SSIM / Pixel-Diff** tra `blueprint.html` sorgente e render nativo `femtovg`.
  - Genera l'immagine diagnostica unificata `target/gui_audit/<plugin>_vision.png` (side-by-side: render reale `1x` | render reale `2x` | overlay X-Ray con box verdi/gialli/rossi).
- **Livello 2 — Occhio Multimodale VLM (`--ai-vision`, Ollama locale `qwen2.5vl`/`llava` o API opzionale):**
  - Analizza `target/gui_audit/<plugin>_vision.png` con una rubrica fissa da art director audio (realismo materico PNG su pannello, leggibilità serigrafie, gerarchia visiva, allineamento perni/tacche/ago VU, assenza artefatti) restituendo `score` (`1..10`), `passed: score >= 8` e `issues: [{widget, problem, css_fix_hint}]` azionabili direttamente sul `blueprint.html`.
