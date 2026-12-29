# Piano: correzione bug residue — Mondo Spezzato

## Stato attuale

Fix critici già applicati in precedenza (URL Supabase, `res.ok`, coordinate mappa, pulizia parziale `animatedEntities`, rimozione file `.bak`).

## Task completati

### Task 1: Fix `animatedEntities` per preservare voci `customTick` ✅
**File:** `js/ui.js` (`saveAvatarDNA`, `equipItem`), `js/auth.js` (`initAuthAndProfile`), `world.js` (3 punti)

**Problema risolto:** il filtro che rimuove le voci riferite a mesh non più in scena scartava anche le voci `{ customTick: tickFn }`, che non hanno `mesh`.

**Soluzione:** aggiunto `if (a.customTick) return true;` all'inizio di ogni filtro, così le voci `customTick` sopravvivono al rebuild dell'avatar.

---

### Task 2: Purga entità fantasma da `worldEntitiesList` ✅
**File:** `js/world-sync.js`

**Problema risolto:** `worldEntitiesList` cresceva solo per aggiunta; entità cancellate dal DB restavano nella scena, minimappa e mappa mondiale.

**Soluzione:**
- Aggiunta `entityRoots = new Map()` a livello di modulo per tracciare i root 3D (`npc`, `fauna/flora`, `glb_url`) rimovibili dalla scena.
- `renderEntity3D` registra ora il root in `entityRoots` per i casi sincroni (`npc`, `fauna/flora`, `glb_url` nel callback).
- Nel `setInterval` dei 20s: dopo aver inserito le entità nuove, si calcola l'insieme degli ID presenti nel DB; le entità di `worldEntitiesList` non più nel DB vengono rimosse dalla scena (se hanno root tracciato) e dalle liste `worldEntitiesList` e `interactiveEntities`.

---

### Task 3: Fix `safeParseJSON` fragile in `api/turn.js` ✅
**File:** `api/turn.js`

**Problema risolto:** `safeParseJSON` estraeva fra il primo `{` e l'ultimo `}` senza tentare prima un `JSON.parse` diretto, rischiando di estrarre frammenti corrotti da risposte AI con testo circostante.

**Soluzione:** si prova prima `JSON.parse(clean)` diretto sulla stringa pulita (rimossi blocchi ```json); solo in fallback si usa l'estrazione tra parentesi graffe, con ulteriore try/catch interno.

---

### Task 4: `blueprint-builder.js` — sandbox invariata + `console.warn` ✅
**File:** `js/blueprint-builder.js`

**Decisione:** mantenuti `undefined` per `window`, `document`, `fetch`, `localStorage` come sandbox di sicurezza per il codice generato dalle AI. Il `catch` contiene già `console.warn('Errore script procedurale AI su ...', e.message)`. Nessuna modifica necessaria.

---

## Task rimandato

### Task 5: Chiave Supabase anonima hardcodata
Rimandato per decisione dell'utente: la anon key è pubblica per design, ci si basa sulle RLS di Supabase.

---

## Validazione

- `node --check` superato su tutti i 14 file JS modificati/verificati.
- Nessun build step richiesto (file JS serviti direttamente dal browser).
- Per testare: ricaricare la pagina, ricostruire avatar (`saveAvatarDNA`, `equipItem`), verificare che `animatedEntities` non cresca e che `customTick` sopravviva; cancellare un'entità dal DB e verificare che sparisca dalla scena entro 20s.
