const fs = require('fs');
const path = require('path');
const SKILLS = require('../skills');
const GUARD = require('../skills/sentiment_guard');

const BIBLE_DOC = fs.existsSync(path.join(process.cwd(), 'skills/BIBLE_SUMMARY.md'))
  ? fs.readFileSync(path.join(process.cwd(), 'skills/BIBLE_SUMMARY.md'), 'utf8')
  : '';

async function sbFetch(url, key, endpoint, method = 'GET', body = null) {
  const res = await fetch(`${url}/rest/v1/${endpoint}`, {
    method,
    headers: { 'apikey': key, 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Supabase ${method} ${endpoint} failed: ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

function safeParseJSON(raw, fallback) {
  try {
    const clean = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
    return JSON.parse(clean);
  } catch (err) {
    try {
      const s = clean.indexOf('{'), e = clean.lastIndexOf('}');
      if (s !== -1 && e !== -1 && e > s) return JSON.parse(clean.slice(s, e + 1));
    } catch (err2) {}
  }
  return fallback;
}

async function generateWithFallback({ groqKey, orKey, geminiKey }, systemPrompt, userMessage, temperature = 0.85) {
  const errors = [];
  if (groqKey) {
    try {
      const ep = 'https://' + String.fromCharCode(97,112,105,46,103,114,111,113,46,99,111,109) + '/openai/v1/chat/completions';
      for (const m of ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b', 'qwen/qwen3-32b']) {
        const res = await fetch(ep, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${groqKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: m, messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userMessage }], temperature, max_tokens: 1500 })
        });
        const j = await res.json();
        if (j.choices?.[0]?.message?.content) return { content: j.choices[0].message.content, usedModel: `groq:${m}` };
      }
    } catch (e) { errors.push('Groq:' + e.message); }
  }
  if (geminiKey) {
    try {
      const ep = 'https://' + String.fromCharCode(103,101,110,101,114,97,116,105,118,101,108,97,110,103,117,97,103,101,46,103,111,111,103,108,101,97,112,105,115,46,99,111,109) + `/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`;
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: systemPrompt }] }, contents: [{ parts: [{ text: userMessage }] }], generationConfig: { temperature } })
      });
      const j = await res.json();
      const txt = j.candidates?.[0]?.content?.parts?.[0]?.text;
      if (txt) return { content: txt, usedModel: 'gemini:gemini-3.5-flash-lite' };
    } catch (e) { errors.push('Gemini:' + e.message); }
  }
  if (orKey) {
    try {
      const ep = 'https://' + String.fromCharCode(111,112,101,110,114,111,117,116,101,114,46,97,105) + '/api/v1/chat/completions';
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${orKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'openrouter/free', messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userMessage }], temperature },)
      });
      const j = await res.json();
      if (j.choices?.[0]?.message?.content) return { content: j.choices[0].message.content, usedModel: 'openrouter/free' };
    } catch (e) { errors.push('OR:' + e.message); }
  }
  throw new Error('Provider AI falliti: ' + errors.join(' | '));
}

function roll(max) { return Math.floor(Math.random() * max); }
function pick(arr) { return arr[roll(arr.length)]; }
function shuffle(arr) { const c = arr.slice(); for (let i = c.length - 1; i > 0; i--) { const j = roll(i + 1); [c[i], c[j]] = [c[j], c[i]]; } return c; }
function weightedPick(items) {
  const total = items.reduce((s, it) => s + it.w, 0);
  let r = roll(total);
  for (const it of items) { if (r < it.w) return it.id; r -= it.w; }
  return pick(items.map(i => i.id));
}

const PLAN_CATEGORY = 'piano_segreto_giornaliero';
const PLAN_DIRECTIONS = ['CONQUISTA', 'INGANNO', 'CAOS', 'GENESI_STIRPE', 'MONOPOLIO_ECONOMICO', 'RITO_ARCANO'];
const PLAN_CONTENT = {
  CONQUISTA: 'Spremi il territorio e le rotte commerciali, trasformando la tua influenza in possesso concreto.',
  INGANNO: 'Compra fiducia, diffonde pettegolezzi e induci una rivale a sprecare potere su un falso obiettivo.',
  CAOS: 'Accendi conflitti minori, instabili narrazioni e fazioni interne per indebolire gli altri due.',
  GENESI_STIRPE: 'Genera stirpe, NPC o creature con tratti che amplino la tua discendenza e la tua eredità.',
  MONOPOLIO_ECONOMICO: 'Controlla risorse, mercanzie e approvvigionamenti per rendere gli altri dipendenti.',
  RITO_ARCANO: 'Esegui un rituale collettivo che cambi le regole del mondo, il clima o le alleanze.'
};

function todayRome() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });
}

function makeDailyPlan(side, previous, turnNumber, worldId) {
  const prior = previous?.rules?.categoria_piano;
  const pool = PLAN_DIRECTIONS.filter(d => d !== prior);
  const seed = Math.abs(Math.sin((turnNumber + 1) * 12.9898 + side.length * 78.233) * 43758.5453);
  const direction = pool[Math.floor(seed * pool.length) % pool.length] || 'CONQUISTA';
  return {
    world_id: worldId,
    creator: side,
    category: PLAN_CATEGORY,
    name: `${side} · ${direction} · ${todayRome()}`,
    rules: {
      data_giorno: todayRome(),
      categoria_piano: direction,
      piano_segreto: `${PLAN_CONTENT[direction]} Tuo piano segreto per oggi è ${direction.toLowerCase()}.`,
      obiettivo_pratico: `Conduci ${direction.toLowerCase()} con almeno 3 azioni coerenti (costruzione, popolazione, geografia, oggetti o depistaggi) e completalo senza rivelarlo agli altri dèi.`,
      progresso: 0,
      target: 3,
      stato: 'attivo'
    }
  };
}

module.exports = async (req, res) => {
  const sbUrl = 'https://' + String.fromCharCode(101,110,106,113,118,109,118,121,100,104,122,121,114,106,107,120,97,122,102,110) + '.supabase.co';
  const sbKey = process.env.SUPABASE_SERVICE_KEY;
  const groqKey = process.env.GROQ_API_KEY;
  const orKey = process.env.OPENROUTER_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!sbKey) return res.status(500).json({ error: 'SUPABASE_SERVICE_KEY mancante' });
  if (!groqKey && !orKey && !geminiKey) return res.status(500).json({ error: 'Nessun provider AI configurato: imposta GROQ_API_KEY, OPENROUTER_API_KEY o GEMINI_API_KEY' });

  try {
    const worlds = await sbFetch(sbUrl, sbKey, 'worlds?slug=eq.steampunk-1&limit=1');
    const world = worlds?.[0];
    if (!world) return res.status(404).json({ error: 'Mondo non trovato' });

    const entities = await sbFetch(sbUrl, sbKey, `world_entities?world_id=eq.${world.id}&limit=200`) || [];
    const primitives = await sbFetch(sbUrl, sbKey, `divine_primitives?world_id=eq.${world.id}&limit=100`) || [];
    const planRows = await sbFetch(sbUrl, sbKey, `divine_primitives?world_id=eq.${world.id}&category=eq.${PLAN_CATEGORY}&order=created_at.desc&limit=50`) || [];
    const items = await sbFetch(sbUrl, sbKey, `world_items?world_id=eq.${world.id}&limit=100`) || [];
    const recentLogs = await sbFetch(sbUrl, sbKey, `divine_logs?world_id=eq.${world.id}&order=created_at.desc&limit=10`) || [];
    const recentLogsAll = await sbFetch(sbUrl, sbKey, `divine_logs?world_id=eq.${world.id}&order=created_at.desc&limit=80`) || [];
    const prayers = await sbFetch(sbUrl, sbKey, `player_prayers?world_id=eq.${world.id}&processed=eq.false&limit=6`) || [];
    const whispers = await sbFetch(sbUrl, sbKey, `creator_whispers?world_id=eq.${world.id}&sender=eq.creator&processed=eq.false&limit=5`) || [];
    const rivalries = await sbFetch(sbUrl, sbKey, `world_rivalries?world_id=eq.${world.id}&active=eq.true&limit=5`) || [];
    let activityEvents = [];
    try {
      activityEvents = await sbFetch(sbUrl, sbKey, `player_activity_events?world_id=eq.${world.id}&order=created_at.desc&limit=10`) || [];
    } catch (e) {
      activityEvents = [];
    }

    const turnNumber = (recentLogs[0]?.turn_number || 0) + 1;
    const guardState = await GUARD.evaluate({ sb: (p,m,b) => sbFetch(sbUrl,sbKey,p,m,b), wid: world.id, entities, prayers, balance: world.territory_balance });

    const today = todayRome();
    const plansBySide = { light: null, dark: null, twilight: null };
    const planProgress = { light: 0, dark: 0, twilight: 0 };
    for (const side of ['light', 'dark', 'twilight']) {
      try {
        const sidePlans = planRows.filter(p => p.creator === side);
        const active = sidePlans.find(p => p.rules?.data_giorno === today && p.rules?.stato === 'attivo');
        if (active) { plansBySide[side] = active; continue; }
        const expired = sidePlans.filter(p => p.rules?.data_giorno && p.rules.data_giorno < today && p.rules?.stato === 'attivo');
        for (const old of expired) {
          await sbFetch(sbUrl, sbKey, `divine_primitives?id=eq.${encodeURIComponent(old.id)}`, 'PATCH', { rules: { ...old.rules, stato: 'archiviato' } }).catch(() => {});
        }
        const previous = sidePlans
          .filter(p => p.rules?.data_giorno && p.rules.data_giorno < today)
          .sort((a, b) => String(b.rules?.data_giorno).localeCompare(String(a.rules?.data_giorno)))[0];
        const created = await sbFetch(sbUrl, sbKey, 'divine_primitives', 'POST', makeDailyPlan(side, previous, turnNumber, world.id));
        plansBySide[side] = Array.isArray(created) ? created[0] : created;
      } catch (e) {
        console.error('Piano segreto non generato per', side, e.message);
        try {
          await sbFetch(sbUrl, sbKey, 'divine_logs', 'POST', {
            world_id: world.id,
            turn_number: turnNumber,
            speaker: side,
            message: `[PIANO SEGRETO NON GENERATO] Errore temporaneo: ${e.message}`
          });
        } catch (e2) { /* best effort */ }
      }
    }

    const stats = {
      citta: { attuali: entities.filter(e => e.entity_type.includes('citta') || e.entity_type === 'insediamento').length, max: 128 },
      montagne: { attuali: entities.filter(e => e.entity_type === 'geografia_montagna').length, max: 192 },
      laghi_mari: { attuali: entities.filter(e => e.entity_type === 'geografia_lago' || e.entity_type === 'geografia_mare').length, max: 128 },
      foreste: { attuali: entities.filter(e => e.entity_type === 'geografia_foresta').length, max: 160 },
      animali: { attuali: entities.filter(e => e.entity_type === 'fauna').length, max: 320 },
      piante: { attuali: entities.filter(e => e.entity_type === 'flora').length, max: 320 },
      npc: { attuali: entities.filter(e => e.entity_type.startsWith('npc_')).length, max: 4000 },
      razze: { attuali: primitives.filter(p => p.category === 'razza_giocabile').length, max: 160 },
      oggetti: { attuali: items.length, max: 96 }
    };

    const ratios = Object.values(stats).map(s => Math.min(1, s.attuali / s.max));
    const saturationPct = Math.round((ratios.reduce((a, b) => a + b, 0) / ratios.length) * 100);

    // Determina quali skill sono SATURATE (bloccate fisicamente) e quali invece sono ancora scarse
    const saturatedSkills = new Set();
    if (stats.citta.attuali >= stats.citta.max) saturatedSkills.add('master_builder');
    if (stats.montagne.attuali >= stats.montagne.max && stats.laghi_mari.attuali >= stats.laghi_mari.max && stats.foreste.attuali >= stats.foreste.max) saturatedSkills.add('shape_geography');
    if (stats.animali.attuali >= stats.animali.max && stats.piante.attuali >= stats.piante.max) saturatedSkills.add('ecosystem');
    if (stats.razze.attuali >= stats.razze.max) saturatedSkills.add('create_race_or_npc');
    if (stats.npc.attuali >= stats.npc.max) saturatedSkills.add('populate_zone');
    if (stats.oggetti.attuali >= stats.oggetti.max) saturatedSkills.add('forge_item');

    const neededList = Object.entries(stats)
      .filter(([, v]) => v.attuali < v.max)
      .map(([k, v]) => `${k}: ${v.attuali}/${v.max}`)
      .join(', ');
    const bal = world.territory_balance || { light: 34, dark: 33, twilight: 33 };
    const sides = ['light', 'dark', 'twilight'];

    const logCounts = { light: 0, dark: 0, twilight: 0 };
    recentLogsAll.forEach(l => { if (logCounts[l.speaker] !== undefined) logCounts[l.speaker] += 1; });

    const settlements = entities.filter(e => {
      const t = String(e.entity_type || '');
      return t.includes('citta') || t === 'insediamento' || Boolean(e.visual_params?.is_city_hub);
    });
    const raceCount = primitives.filter(p => p.category === 'razza_giocabile').length;
    const npcCount = entities.filter(e => String(e.entity_type || '').startsWith('npc')).length;
    const activityCount = entities.filter(e => e.entity_type === 'attività' || String(e.entity_type || '').startsWith('attività_')).length;
    const settlementCount = Math.max(1, settlements.length);
    const antiSpamCities = settlements.length > 0 && (
      raceCount / settlementCount < 1 ||
      npcCount / settlementCount < 2 ||
      (activityCount > 0 && activityCount / settlementCount < 1)
    );

    const categorizeEntity = (e) => {
      const t = String(e.entity_type || '');
      if (e.visual_params?.is_activity || t === 'attività' || t.startsWith('attività_')) return 'attività';
      if (t.startsWith('npc') || t.startsWith('razza')) return 'razze';
      if (t.startsWith('geografia') || t.includes('citta') || t === 'insediamento' || e.visual_params?.is_city_hub) return 'edilizia';
      if (t === 'world_item') return 'reliquie';
      return 'altro';
    };
    const lastActionType = { light: null, dark: null, twilight: null };
    [...entities, ...items.map(it => ({ entity_type: 'world_item', created_by: it.created_by, visual_params: {} }))]
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
      .slice(0, 80)
      .forEach(e => {
        const type = categorizeEntity(e);
        if (type !== 'altro' || lastActionType[e.created_by] === null) {
          lastActionType[e.created_by] = type;
        }
      });

    const forceBattle = req.query?.force_battle === 'true';
    const battleAttacker = req.query?.force_attacker || 'light';
    const battleDefender = battleAttacker === 'light' ? 'dark' : 'light';

    let speakers;
    if (forceBattle) {
      speakers = [battleAttacker, battleDefender, 'twilight'];
    } else {
      let firstSpeaker = null;
      if (prayers[0]?.target_deity && sides.includes(prayers[0].target_deity) && roll(3) !== 0) {
        firstSpeaker = prayers[0].target_deity;
      } else {
        const weights = sides.map(s => ({ id: s, w: Math.max(1, 8 - logCounts[s]) + Math.round((bal[s] || 33) / 100) }));
        firstSpeaker = weightedPick(weights);
      }
      const others = shuffle(sides.filter(s => s !== firstSpeaker));
      const intervention = roll(10) < 3 ? pick(sides) : null;
      speakers = [firstSpeaker, others[0], others[1]];
      if (intervention && !speakers.includes(intervention)) {
        speakers.push(intervention);
      }
    }

    const skillsManual = Object.entries(SKILLS)
      .filter(([k]) => !['terraform', 'build_settlement'].includes(k) && !saturatedSkills.has(k))
      .map(([, v]) => '- ' + v.desc).join('\n');

    
    // Umore di base per divinità (preghiere + bilanciamento), poi modificato a catena dal dialogo
    const baseMoods = {
      light: prayers.some(p => p.target_deity === 'light')
        ? 'COMMOSSO E VIGILE (Un mortale ha pregato al tuo altare: ascolta e rispondi al suo appello!)'
        : (bal.dark > bal.light + 6
            ? 'ORGOGLIO FERITO E SFIDA (L’Ombra si espande troppo: incalza Noxum e valuta se plasmare un baluardo o una creatura protettrice)'
            : 'ISPIRAZIONE CREATIVA O CONTEMPLAZIONE (Dialoga con gli altri dèi; agisci nel mondo solo se senti l’impulso di arricchire biomi, piante o animali)'),
      dark: prayers.some(p => p.target_deity === 'dark')
        ? 'INTRIGATO E TENTATORE (Un mortale ha bussato all’Abisso: offri potere o sfida i tuoi rivali!)'
        : (bal.light > bal.dark + 6
            ? 'FURORE AMBIZIOSO (Aurelius accumula troppo potere: contrattacca a parole o scatena nuove creature e fortezze)'
            : 'CALCOLO SORNIONE (Provoca Aurelius, tenta Vaelen e crea qualcosa solo se serve a espandere la tua influenza)'),
      twilight: Math.abs(bal.light - bal.dark) > 8 && roll(3) !== 0
        ? 'AGO DELLA BILANCIA IN ALLERTA (Uno dei due sta prevalendo: alleati subito con il più debole per riequilibrare il mondo!)'
        : pick([
            'IRONICO E OPPORTUNISTA (Stuzzica entrambi, proteggi i Traditori e decidi se indurre una tregua, una festa o popolare la Soglia)',
            'SCHIERAMENTO IMPROVVISO (Cambia alleanza senza preavviso: oggi sei con chi meno te lo aspetti)',
            'NEUTRALITÀ ARROGANTE (Osservi dall’alto, parli solo per mettere i bastoni tra le ruote a entrambi)',
            'GIOCO DOPPIO (Prometti qualcosa a ciascuno, poi fai tutt’altro)'
          ])
    };

    function moodFor(side) {
      let m = baseMoods[side];
      const last = turnDialogue[turnDialogue.length - 1];
      if (last && last.side !== side) {
        const reactions = {
          light: ` Parola di ${last.name}: "${last.message}". Ti risuona dentro, non puoi ignorarlo.`,
          dark: ` Hai sentito ${last.name} dire: "${last.message}". Un'offesa o un'opportunità?`,
          twilight: `${last.name} ha appena sussurrato: "${last.message}". Tu sai già come voltarlo a tuo favore.`
        };
        m += reactions[side];
        if (roll(4) === 0) {
          m += ' Qualcosa ti spinge ad agire d’impulso, contro ogni logica.';
        }
      }
      return m;
    }
    const worldContext = `MONDO: ${world.official_name} (Turno #${turnNumber}, Saturazione: ${saturationPct}%).
MEMORIA: ${world.world_memory_summary}
CENSIMENTO & QUOTE (Solo queste categorie possono ancora crescere; tutte le altre sono sature e vietate): ${neededList || 'TUTTO COMPLETO — Modalità Storia Viva e Dialoghi'}.
GUARDRAIL UTENTI: ${guardState.directive}.

RIVALITÀ: ${JSON.stringify(rivalries)}.
PREGHIERE: ${JSON.stringify(prayers)}.
ATTIVITÀ GIOCATORI RECENTI: ${JSON.stringify(activityEvents.map(a => ({ player: a.player_id, activity: a.activity_id, result: a.result, reward: a.reward })))}.
${whispers.length ? `ORDINE SEGRETO DEL CREATORE SEMIDIVINO: ${JSON.stringify(whispers)}` : ''}
ULTIMI DIALOGHI: ${JSON.stringify(recentLogs.reverse().map(l => ({ chi: l.speaker, msg: l.message })))}`;

    const profiles = {
      light: { name: world.deity_light_name || 'Aurelius Solis', role: 'Sei AURELIUS SOLIS (Luce: Gotico Steampunk, Architettura Romana, case in legno, armonia).' },
      dark: { name: world.deity_dark_name || 'Noxum Obsidian', role: 'Sei NOXUM OBSIDIAN (Ombra: fortezze d’ossidiana, case in lamiera, espansione verso Nord).' },
      twilight: { name: world.deity_twilight_name || 'Vaelen della Soglia', role: 'Sei L’ARBITRO DELL’ETERNO CREPUSCOLO (z=0: cambi alleanza tra Luce e Ombra per mantenere equilibrio, commercio e Traditori).' }
    };

    const turnDialogue = [], executedSkills = [], usedModels = [];
    const deityTemp = { light: 0.75, dark: 1.15, twilight: 0.95 };
    for (let beatIdx = 0; beatIdx < speakers.length; beatIdx++) {
      const side = speakers[beatIdx];
      const currentMood = moodFor(side);
      const prof = profiles[side];
      const last = turnDialogue[turnDialogue.length - 1];
      const echo = last ? `ULTIMA BATTUTA (${last.name}, ${last.side}): "${last.message}". ` : '';
      const ownPlan = plansBySide[side];
      const secretBlock = ownPlan?.rules
        ? `\nTUO PIANO SEGRETO DI OGGI (solo per te, NON rivelarlo né svelare piani altrui): direzione=${ownPlan.rules.categoria_piano} | piano=${ownPlan.rules.piano_segreto} | obiettivo pratico=${ownPlan.rules.obiettivo_pratico} | progresso=${ownPlan.rules.progresso}/${ownPlan.rules.target}. Conduci il piano con azioni e depistaggi coerenti.`
        : '';
      const regionBlock = side === 'twilight'
        ? '\nZONA OPERATIVA: sei attivo sulla fascia centrale z∈[-1500,1500]. Punta le tue azioni, le costruzioni e le attività su questa fascia per mantenere la Soglia viva.'
        : '';
      const alternationBlock = lastActionType[side]
        ? `\nALTERNIAZIONE: nell'ultima ondata hai agito con ${lastActionType[side]}; oggi preferisci un'altra categoria (edilizia, razze, attività, reliquie) per evitare ripetizione.`
        : '';
      const antiSpamBlock = antiSpamCities
        ? '\nANTI-SPATIOTYPE: le proporzioni razze/NPC/attività per insediamento sono basse; NON creare nuove città con master_builder/build_settlement in questo turno.'
        : '';
      const battleSys = forceBattle
        ? (side === battleAttacker
            ? 'MODALITA BATTAGLIA: sei l ATTACCANTE. Devi conquistare territorio. Usa almeno 1 skill (master_builder, shape_geography, populate_zone, forge_item). Sii aggressivo.'
            : side === battleDefender
            ? 'MODALITA BATTAGLIA: sei il DIFENSORE. Proteggi il tuo territorio. Usa almeno 1 skill di rafforzamento.'
            : 'MODALITA BATTAGLIA: sei coinvolto, schierati o crea caos. Devi usare almeno 1 skill.')
        : '';
      const sys = `${prof.role}
STATO D'ANIMO IN QUESTO ISTANTE: ${currentMood}.
${echo}
${BIBLE_DOC}
${battleSys}
${regionBlock}
${secretBlock}
${alternationBlock}
${antiSpamBlock}
REGOLA DI CONVERSAZIONE VIVA E IMPREVEDIBILE:
- Parla direttamente per nome agli altri dèi (Aurelius, Noxum, Vaelen) rispondendo a ciò che hanno appena detto o agli eventi in corso.
- NON sei obbligato a costruire ad ogni battuta: se il tuo stato d'animo ti porta a discutere, negoziare, minacciare o rispondere a un mortale, lascia "azioni": [] (SE force_all è attivo, DEVI includere almeno 1 azione tra master_builder, create_race_or_npc, shape_geography o forge_item!).
- Agisci con una skill SOLO quando l'emozione o la piega del dialogo lo giustificano davvero, MA occasionalmente agisci d'impulso anche senza motivo apparente.
- Usa nomi Tolkieniano-Norreni evocativi e ZERO coordinate tecniche nel dialogo.
SKILLS DISPONIBILI:
${skillsManual}
Rispondi SOLO JSON valido: {"nome_divino":"${prof.name}","battuta":"...","azioni":[]}`;
      const temp = Math.min(1.5, deityTemp[side] + roll(3) * 0.1);
      const resAi = await generateWithFallback({ groqKey, orKey, geminiKey }, sys, `${worldContext}\nBATTUTE QUESTO TURNO: ${JSON.stringify(turnDialogue)}`, temp);
      usedModels.push(`${side}:${resAi.usedModel}`);
      const parsed = safeParseJSON(resAi.content, { nome_divino: prof.name, battuta: resAi.content.slice(0, 240), azioni: [] });
      const msgText = parsed.battuta || '...';
      turnDialogue.push({ side, name: parsed.nome_divino || prof.name, message: msgText });
      await sbFetch(sbUrl, sbKey, 'divine_logs', 'POST', { world_id: world.id, turn_number: turnNumber, speaker: side, message: `${parsed.nome_divino || prof.name}: ${msgText}` });

      const beatActionsBefore = executedSkills.filter(es => es.side === side && !es.error).length;
      if (Array.isArray(parsed.azioni)) {
        for (const act of parsed.azioni.slice(0, 3)) {
          if (act?.skill && SKILLS[act.skill] && !saturatedSkills.has(act.skill) && !(guardState.blockedSkillsBySide[side] || []).includes(act.skill)) {
            try {
              await SKILLS[act.skill].run({ sb: (p,m,b) => sbFetch(sbUrl,sbKey,p,m,b), wid: world.id, side, turn: turnNumber }, act.params || {});
              executedSkills.push({ side, skill: act.skill, name: act.params?.nome || act.params?.name || 'ok' });
            } catch (e) { executedSkills.push({ side, skill: act.skill, error: e.message }); }
          }
        }
      }

      // Wild card: occasional azione impulsiva anche se l'IA non ne ha scelta nessuna
      const executedThisBeat = executedSkills.filter(es => es.side === side).length;
      if (executedThisBeat === 0 && roll(20) === 0) {
        const available = Object.entries(SKILLS)
          .filter(([k]) => !saturatedSkills.has(k) && !(guardState.blockedSkillsBySide[side] || []).includes(k))
          .map(([k]) => k);
        if (available.length) {
          const wild = pick(available);
          try {
            await SKILLS[wild].run({ sb: (p,m,b) => sbFetch(sbUrl,sbKey,p,m,b), wid: world.id, side, turn: turnNumber }, {});
            executedSkills.push({ side, skill: wild, name: 'impulso_divino' });
          } catch (e) { executedSkills.push({ side, skill: wild, error: e.message }); }
        }
      }

      const beatActionsAfter = executedSkills.filter(es => es.side === side && !es.error).length;
      planProgress[side] += Math.max(0, beatActionsAfter - beatActionsBefore);
    }

    for (const side of ['light', 'dark', 'twilight']) {
      const plan = plansBySide[side];
      if (!plan?.id || plan.rules?.stato !== 'attivo') continue;
      const target = Number(plan.rules.target) || 3;
      const progress = Math.min(target, (Number(plan.rules.progresso) || 0) + (planProgress[side] || 0));
      try {
        if (progress >= target) {
          await sbFetch(sbUrl, sbKey, `divine_primitives?id=eq.${encodeURIComponent(plan.id)}`, 'PATCH', { rules: { ...plan.rules, progresso: progress, stato: 'completato' } });
          await sbFetch(sbUrl, sbKey, 'divine_logs', 'POST', {
            world_id: world.id,
            turn_number: turnNumber,
            speaker: side,
            message: `[PIANO SEGRETO COMPLETATO] ${side} ha completato ${plan.rules.categoria_piano}: ${plan.rules.obiettivo_pratico}`
          });
          executedSkills.push({ side, skill: 'piano_segreto', name: plan.rules.categoria_piano, completed: true });
        } else {
          await sbFetch(sbUrl, sbKey, `divine_primitives?id=eq.${encodeURIComponent(plan.id)}`, 'PATCH', { rules: { ...plan.rules, progresso: progress } });
        }
      } catch (e) {
        console.error('Aggiornamento piano segreto fallito per', side, e.message);
      }
    }

    if (forceBattle) {
      const twExecuted = executedSkills.filter(es => es.side === 'twilight').length;
      if (twExecuted === 0) {
        const available = Object.entries(SKILLS).filter(([k]) => !saturatedSkills.has(k)).map(([k]) => k);
        if (available.length) {
          const wild = pick(available);
          try {
            await SKILLS[wild].run({ sb: (p,m,b) => sbFetch(sbUrl,sbKey,p,m,b), wid: world.id, side: 'twilight', turn: turnNumber }, {});
            executedSkills.push({ side: 'twilight', skill: wild, name: 'obbligo_battaglia' });
          } catch (e) { executedSkills.push({ side: 'twilight', skill: wild, error: e.message }); }
        }
      }
    }
    if (prayers.length > 0) await sbFetch(sbUrl, sbKey, `player_prayers?world_id=eq.${world.id}&processed=eq.false`, 'PATCH', { processed: true });
    if (whispers.length > 0) {
      await sbFetch(sbUrl, sbKey, `creator_whispers?world_id=eq.${world.id}&sender=eq.creator&processed=eq.false`, 'PATCH', { processed: true });
      await sbFetch(sbUrl, sbKey, 'creator_whispers', 'POST', { world_id: world.id, sender: 'twilight', target: 'creator', message: `Abbiamo eseguito la tua volontà, Architetto.`, processed: true });
    }

    const chapters = await sbFetch(sbUrl, sbKey, `world_chapters?world_id=eq.${world.id}&order=chapter_number.desc&limit=1`) || [];
    let story = null;
    if (!chapters.some(c => c.chapter_number === 0) || req.query?.force_chapter === 'true') {
      const nextNum = chapters.length ? (chapters[0].chapter_number + 1) : 0;
      const ep = await generateWithFallback({ groqKey, orKey, geminiKey }, 'Sei lo SCRITTORE DELL’EPICA (Silmarillion Steampunk, Show Don’t Tell). Rispondi SOLO JSON: {"titolo":"...","racconto":"..."}', `Capitolo #${nextNum}. Dialoghi: ${JSON.stringify(turnDialogue)}`);
      story = safeParseJSON(ep.content, { titolo: nextNum === 0 ? 'Prologo: La Genesi di Eclisse di Ferro' : `Capitolo ${nextNum}`, racconto: ep.content });
      await sbFetch(sbUrl, sbKey, 'world_chapters', 'POST', { world_id: world.id, era: world.current_era, chapter_number: nextNum, title: story.titolo, content: story.racconto });
    }

    return res.status(200).json({ success: true, turnNumber, saturationPct, usedModels, turnDialogue, executedSkills, story });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
