# Piano: costrutti 3D delle AI e dialoghi tra divinità — Mondo Spezzato

## Obiettivo

Far apparire nel gioco:
1. I costrutti 3D generati dalle divinità AI (statue, edifici, geografia, fauna/flora, modelli Blender)
2. I dialoghi tra le divinità (turni divini) con notifica visiva

## Cause radice identificate

### Costrutti 3D mancanti
- `blender_worker.js` è uno script standalone (non servito dall'API). I modelli creati via skill `blender_forge` restano in `blender_models` con status `pending` e non diventano mai entità `world_entities` se il worker non gira.
- Le skill che creano entità dirette (`master_builder`, `shape_geography`, `ecosystem`, `forge_item`) vengono eseguite solo durante un turno divino (`POST /api/turn`), che non avviene automaticamente — l'utente deve cliccare "Esegui Turno Ora".
- Il polling del frontend (20s) su `world_entities` cattura le nuove entità, ma solo se il turno è stato eseguito.

### Dialoghi tra divinità mancanti
- I dialoghi vengono generati solo durante un turno (`/api/turn`) e salvati in `divine_logs`. Nessun turno automatico programmato.
- Vengono mostrati solo nella modale `modal-comics` quando l'utente la apre esplicitamente. Nessuna notifica visiva per nuovi dialoghi.
- Se nessun provider AI (GROQ_API_KEY, OPENROUTER_API_KEY, GEMINI_API_KEY) è configurato, `generateWithFallback` lancia errore e il turno non produce nulla.

## Task di implementazione

### T1 — Notifica visiva nuovi dialoghi e costrutti
**File:** `js/ui.js`, `js/world-sync.js`, `index.html`

Aggiungere un badge/contatore nella HUD (es. accanto al pulsante "💬 Fumetti" o alla minimappa) che si aggiorna quando arrivano nuovi `divine_logs` o nuove `world_entities` via realtime/polling.
- Contatore `divine_logs` non letti: incrementa su ogni nuovo log via channel `divine_logs`.
- Contatore nuove entità: incrementa su ogni nuova `world_entities` via channel.
- Click sul badge apre `modal-comics` (per i dialoghi) o `modal-map` (per le nuove entità).

**Criterio di accettazione:** un badge numerico appare in HUD quando ci sono nuovi dialoghi o nuove entità; click apre la modale corretta.

### T2 — Mostra automatica nuovi costrutti 3D in scena
**File:** `js/world-sync.js`

Il `startRealtimeSync` già fa polling + channel INSERT. Verificare che le entità create durante un turno (skill `master_builder`, `shape_geography`, `ecosystem`, ecc.) appaiano immediatamente in scena senza ricaricare la pagina.
- Il channel `postgres_changes` su `world_entities` INSERT già chiama `renderEntity3D(p.new)`. Confermare che funzioni per tutti i tipi di entità (città, edifici, geografia, fauna/flora, portali).
- Se un'entità ha `vp.glb_url`, il caricamento GLTF è asincrono: l'entità appare quando il modello carica. Aggiungere un placeholder visibile (etichetta + sfera colorata) in attesa del caricamento GLB.

**Criterio di accettazione:** dopo un turno, i nuovi edifici/monti/creature appaiono in scena entro pochi secondi senza ricaricare la pagina.

### T3 — Integrazione blender_worker come endpoint o processo documentato
**File:** `api/` (nuovo file `api/blender.js` o simile), documentazione

`blender_worker.js` deve poter essere avviato:
- Opzione A: come endpoint API (`POST /api/blender/process`) che processa la coda `blender_models` in pending.
- Opzione B: script standalone da eseguire separatamente (documentato in README).

Quando un modello viene compilato, `blender_worker.js` inserisce una nuova `world_entities` con `visual_params.glb_url`, che il frontend renderizza automaticamente.

**Criterio di accettazione:** un modello in `pending` diventa un'entità 3D visibile in scena dopo l'esecuzione del worker/endpoint.

### T4 — Turno divino automatico (opzionale)
**File:** `js/main.js` o `api/turn.js`

Aggiungere un intervallo automatico (es. ogni 5-10 minuti) che chiama `/api/turn?force_all=true` per generare nuovi dialoghi e costrutti senza intervento manuale. Oppure rendere più visibile il pulsante "Esegui Turno Ora" nella HUD.

**Decisione da prendere con l'utente:** turno automatico sì/no e con quale frequenza.

### T5 — Verifica provider AI configurati
**File:** `api/turn.js`, documentazione

Aggiungere un controllo all'avvio del server (o nella risposta di `/api/turn`) che avverta se nessun provider AI (GROQ/OPENROUTER/GEMINI) è configurato, spiegando perché i turni non producono dialoghi.

**Criterio di accettazione:** messaggio di errore chiaro se nessuna chiave AI è presente nelle variabili d'ambiente.

## Dipendenze

- T1 e T2 dipendono da `state.currentWorld` essere valorizzato (già gestito).
- T3 richiede Blender installato nell'ambiente di esecuzione del worker.
- T4 richiede almeno un provider AI configurato.

## Validazione

1. Eseguire un turno manuale (`/api/turn?force_all=true`) e verificare che appaiano nuovi dialoghi in `modal-comics` e nuove entità in scena.
2. Creare un modello via `blender_forge`, eseguire `blender_worker.js`, verificare che l'entità 3D appaia in scena.
3. Verificare che il badge HUD si aggiorni su nuovi log/entità.

## Domande aperte per l'utente

1. Vuoi un turno divino automatico periodico? Se sì, ogni quanto? (Consigliato: ogni 5 minuti, oppure solo manuale)
2. Vuoi che `blender_worker.js` sia integrato come endpoint API (`POST /api/blender/process`) o preferisci mantenerlo come script standalone da eseguire separatamente?
3. Dove preferisci che appaia la notifica per nuovi dialoghi? (HUD top accanto a "💬 Fumetti", o notifica toast temporanea)

## Plan file

`.kilo/plans/1798531493910-costrutti-3d-e-dialoghi-ia.md`
