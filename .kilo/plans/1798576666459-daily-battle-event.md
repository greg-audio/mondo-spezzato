# Plan: Daily 18:00 Battle Event (Conquista)

## Goal
Aggiungere un evento di battaglia giornaliero alle 18:00 italiane (CET/CEST) tra le tre divinità. Una volta una conquista (attacco), l'altra una difesa, alternando. Twilight non parla più solo: usa skill d'attacco/difesa. Vittoria sposta `territory_balance`. I giocatori partecipano in modo misto (divinità agiscono via skill, eventi visibili ai giocatori).

## Decisions (from user answers)
- Trigger: Supabase pg_cron ogni giorno alle 18:00 CET/CEST
- Meccanica: spostamento di `world.territory_balance` (percentuali light/dark/twilight)
- Partecipazione: mista (divinità eseguono skill, giocatori vedono eventi e possono reagire)
- Twilight: esegue skill d'attacco/difesa durante la battaglia, non solo dialogo

## Files to modify / create

### 1. `api/battle.js` (NEW)
Nuovo endpoint API che esegue una battaglia tra divinità.

Funzioni:
- **Dedup giornaliero**: leggere `worlds.last_battle_date`; se uguale a oggi (fuso italiano), skip con messaggio "già eseguita oggi".
- **Alternanza attacco/difesa**: leggere `worlds.last_attacker`. Se `null` o `light` → attacca `dark` (difende `light`); se `dark` → attacca `light` (difende `dark`). Twilight non è mai l'attaccante principale ma partecipa sempre.
- **Modalità battaglia**: richiamare la logica di `api/turn.js` con flag `force_battle=true`, oppure duplicare il loop di dialogo con system prompt orientati al combattimento.
- **Twilight obbligato ad agire**: in battle mode, twilight deve eseguire almeno 1 skill (es. `populate_zone`, `shape_geography`, `master_builder`, `forge_item`) invece di solo parlare.
- **Shift territorio**: calcolare vincitore (basato su skill eseguite, tiro di dado, o risultato IA). Spostare X% (suggerito 3-5%) dalla fazione perdente alla vincente in `world.territory_balance`. Clampare valori tra 10 e 80.
- **Eventi visibili**: inserire record in `world_events` con titolo/descrizione della battaglia, risultato, shift di territorio.
- **Aggiornamento mondo**: salvare `last_battle_date` (data odierna fuso italiano) e `last_attacker` su `worlds`.
- **Risposta JSON**: `{ battleDate, attacker, defender, winner, territoryShift, executedSkills, turnDialogue, worldEvents }`.

### 2. `api/turn.js` (MODIFY)
Aggiungere supporto per `req.query.force_battle === 'true'`:
- Quando attivato, saltare la logica di speaker order normale e usare un ordine forzato: `[attaccante, difensore, twilight]`.
- System prompt per ogni divinità in battle mode: istruzioni aggressive, "devi usare almeno 1 skill", "obiettivo: conquistare territorio o difendere".
- Twilight riceve system prompt che lo spinge ad agire (skill), non solo parlare.
- Temperatura più alta per Ombra (1.15) come già fatto nel piano precedente.

### 3. Database (Supabase)
Una delle due:
- **Opzione A (consigliata se disponibile)**: estensione `pg_net` + `pg_cron`. Job SQL che chiama `net.http_post('https://<proyecto>.supabase.co/functions/v1/battle' )` o direttamente l'endpoint API.
- **Opzione B (portabile)**: pg_cron inserisce una riga in una tabella `pending_battles`; l'endpoint `/api/battle` (o `/api/turn`) controlla tale tabella ed esegue se presente e non ancora processata.

Tabelle necessarie (creare via SQL migration o Supabase dashboard):
- `world_battles`: `id`, `world_id`, `battle_date` (date), `attacker` ('light'|'dark'), `defender` ('light'|'dark'), `winner` ('light'|'dark'|'twilight'|'draw'), `territory_shift_pct`, `executed_skills` (jsonb), `created_at` timestamptz.
- Aggiungere colonne a `worlds`: `last_battle_date` (date), `last_attacker` ('light'|'dark'|null).

### 4. Frontend (`js/main.js` e/o `world.js`) (MODIFY)
- Quando si carica la pagina, controllare se c'è un `world_event` di tipo battaglia non ancora mostrato; se sì, mostrare notifica HUD con risultato e shift di territorio.
- Aggiornare le barre `bal-light`/`bal-dark`/`bal-twi` dopo una battaglia (già fatto, basta che il mondo venga ricaricato o fetchato).
- Eventuale bottone "Vedi battaglia" che apre modal con i dettagli.

### 5. pg_cron schedule (SQL da eseguire su Supabase)
```sql
-- Se pg_net disponibile:
SELECT cron.schedule('daily-battle-18it', '0 16 * * *', $$
  SELECT net.http_post(
    url := 'https://<ref>.supabase.co/api/battle',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := '{}'::jsonb
  );
$$);
-- Nota: 16:00 UTC = 17:00 CET / 18:00 CEST. Adattare a seconda del periodo (ora solare/legale).
-- Alternativa senza pg_net: usare Supabase Edge Function o webhook esterno.
```

## Battle flow dettagliato
1. pg_cron spara alle 18:00 IT → chiama `/api/battle`
2. API legge `worlds.last_battle_date`; se = oggi, restituisce `{ skipped: true }`
3. API determina attaccante (alterna da `last_attacker`) e difensore
4. API esegue turn-dialogue in battle mode con 3 speaker: attaccante → difensore → twilight
5. Ogni divinità esegue 1-2 skill (attacco: `master_builder`, `shape_geography`, `populate_zone`; difesa: analoghe sul proprio territorio)
6. Twilight esegue almeno 1 skill (obbligatorio in battle mode)
7. Calcolo vincitore: conteggio skill riuscite + tiro casuale (50/50 + bonus basato su territorio attuale)
8. Shift territorio: vincitore prende 3-5% dal perdente (o da entrambi se vince Twilight)
9. Scrive `world_events`, `world_battles`, aggiorna `worlds`
10. Restituisce JSON con risultato

## Risoluzione problema Twilight
- In `api/turn.js`, battle mode: `speakers = [attacker, defender, 'twilight']` (sempre 3, tutti agiscono)
- System prompt di twilight include: "Sei coinvolto nella battaglia, devi usare almeno una skill per schierarti o creare caos"
- Rimuovere la logica che permette a twilight di avere solo dialogo vuoto

## Validation
- Chiamare manualmente `/api/battle?force=true` e verificare che esegua
- Verificare che `last_battle_date` impedisca doppio fuoco nello stesso giorno
- Verificare che `last_attacker` alterni correttamente tra turni
- Verificare che `territory_balance` si sposti dopo la battaglia
- Verificare che `world_events` contenga un record di tipo battaglia
- Verificare che twilight esegua almeno 1 skill (controllare `executed_skills` per side='twilight')

## Open questions (decisions deferred to implementation agent)
- pg_net disponibile su questo progetto Supabase? Se no, usare Edge Function o pending_battles table.
- Percentuale esatta di shift territorio (suggerito 3-5%, configurabile).
- Numero di skill per divinità per battaglia (suggerito 1-2).
