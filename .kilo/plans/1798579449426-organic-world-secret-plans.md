## Decisioni risolte
- Eventi giocatori: nuova tabella `player_activity_events` (world_id, player_id, activity_id, result, reward, created_at).

## Goal
Trasformare Il Mondo Spezzato in mondo 3D organico/vivo con 3 IA (light/dark/twilight) che generano piani segreti giornalieri invisibili tra loro, con interazione giocatore.

## Fase A — Mondo Organico, Grotte, Personaggi & Armature
- `js/scene.js`: griglia 240x240, export `getTerrainHeight(x,z)` deterministica (colline, valle fiume z=0, spiazzi z=±7500); vertex colors 3 biomi; skydome gradient; PCFSoftShadowMap; fog; particles. Applicare altezza a avatar/NPC/edifici/alberi.
- `skills/shape_geography.js`, `js/geography.js`, `js/architecture.js`: aggiungere `grotta`, `fiume`; grotte cave percorribili (arco, volta, stalattiti, cristalli, PointLight, colliders solo pareti); mari/laghi con spiagge+acqua animata; fiumi sinuosi; montagne bicolore; alberi tronco+chioma. Arricchire case/citta con basamenti, travi, portoni, finestre emissive, piazze, mura, lampioni.
- `js/avatars.js`, `js/ui.js`, `skills/forge_item.js`, `index.html`: anatomia scolpita, tratti razziali, bonus hp/mana in scheda; armature complete/asimmetriche + abiti; modale Armadietto Forgia Giocatore su Supabase `world_items`.

## Fase B — Ecosistema Reattivo
- `api/turn.js`: rimuovere bias `bal.light > bal.dark`; iniziativa per chi ha agito meno; Vaelen attivo su fascia centrale z∈[-1500,1500]; proporzioni anti-spam (no nuove città se ratio razze/NPC/attività per insediamento basso); alternare edilizia/razze/attività/reliquie.
- Nuovo skill `skills/create_activity.js` + `js/activities.js` + `js/controls.js` + `js/ui.js`: attività giocabili (duello_arena, dadi_vapore, enigma_runico, forgia_alchemica, caccia_reliquia) con strutture 3D e modale interazione.
- `skills/create_race_or_npc.js`: nuova razza genera comunità 4-6 NPC (Guardia/Mercante/Esploratore/Sapiente) a raggiera 12-35m. Nuovo skill `skills/move_patrol.js` aggiorna pos_x/pos_z su Supabase e 3D.

## Fase C — Piani Segreti Giornalieri
- `api/turn.js`: usare `divine_primitives` (category `piano_segreto_giornaliero`) con `rules`: data_giorno, categoria_piano, piano_segreto, obiettivo_pratico, progresso:0, target:3, stato:'attivo'. All'avvio turno, per ciascuna fazione senza piano del giorno (archiviare scaduti), generare nuovo piano tra 6 direttrici diverse dal giorno precedente (CONQUISTA, INGANNO, CAOS, GENESI_STIRPE, MONOPOLIO_ECONOMICO, RITO_ARCANO). Mostrare a ciascuna IA solo il proprio piano; inseguirlo con azioni/depistaggi; al completamento (progresso>=target) annunciare in `divine_logs`.
- `js/activities.js`, `js/controls.js`: completamento attività/interazione registra evento Supabase commentato dalle IA turno successivo, aggiornando tensione.

## Failure Modes
- Se `getTerrainHeight` non è deterministica tra client/server, placement mismatch: validare con test comparativi.
- Se IA non genera piano del giorno (provider fail), turno continua senza piano e logga errore; retry al turno successivo.
- Se nuova tabella mancante, fallback a `divine_logs` con tipo `player_activity`.

## Migration
- Aggiungere tabelle/colonne via SQL Supabase: `player_activity_events`, `world_items` (se non esistente), colonne `last_battle_date`/`last_attacker` su `worlds`.
- Nessun bundler: moduli ES nativi; server CJS tramite wrapper.

## Validation
- `node --check` su tutti i file JS nuovi/modificati.
- Test manuale: caricamento pagina, navigazione grotte, interazione attività, turno API con piani segreti, visibilità intel post-completamento.
- ES modules nativi senza bundler; geometrie/materiali condivisi; validare con `node --check`.
- DB: riuso tabelle esistenti; `world_items`, `divine_primitives`, `world_entities`, `divine_logs`.

## Rischi
- `getTerrainHeight` deve essere deterministica e condivisa tra client e (se serve) server; esportare da `js/scene.js`.
- Grotte esplorabili richiedono colliders solo pareti; attenzione a collisioni avatar.
- Piani segreti invisibili: nessuna fuga di dati tra prompt delle 3 IA.

## Validazione
- `node --check` su tutti i file JS modificati/nuovi.
- Test manuale caricamento pagina, interazione attività, turno API con piani segreti.