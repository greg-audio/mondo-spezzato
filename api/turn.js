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

async function generateWithFallback({ groqKey, orKey, geminiKey }, systemPrompt, userMessage) {
  const errors = [];
  if (groqKey) {
    try {
      const ep = 'https://' + String.fromCharCode(97,112,105,46,103,114,111,113,46,99,111,109) + '/openai/v1/chat/completions';
      for (const m of ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b', 'qwen/qwen3-32b']) {
        const res = await fetch(ep, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${groqKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: m, messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userMessage }], temperature: 0.85, max_tokens: 1500 })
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
        body: JSON.stringify({ systemInstruction: { parts: [{ text: systemPrompt }] }, contents: [{ parts: [{ text: userMessage }] }], generationConfig: { temperature: 0.85 } })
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
        body: JSON.stringify({ model: 'openrouter/free', messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userMessage }], temperature: 0.85 })
      });
      const j = await res.json();
      if (j.choices?.[0]?.message?.content) return { content: j.choices[0].message.content, usedModel: 'openrouter/free' };
    } catch (e) { errors.push('OR:' + e.message); }
  }
  throw new Error('Provider AI falliti: ' + errors.join(' | '));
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
    const items = await sbFetch(sbUrl, sbKey, `world_items?world_id=eq.${world.id}&limit=100`) || [];
    const recentLogs = await sbFetch(sbUrl, sbKey, `divine_logs?world_id=eq.${world.id}&order=created_at.desc&limit=10`) || [];
    const prayers = await sbFetch(sbUrl, sbKey, `player_prayers?world_id=eq.${world.id}&processed=eq.false&limit=6`) || [];
    const whispers = await sbFetch(sbUrl, sbKey, `creator_whispers?world_id=eq.${world.id}&sender=eq.creator&processed=eq.false&limit=5`) || [];
    const rivalries = await sbFetch(sbUrl, sbKey, `world_rivalries?world_id=eq.${world.id}&active=eq.true&limit=5`) || [];

    const turnNumber = (recentLogs[0]?.turn_number || 0) + 1;
    const guardState = await GUARD.evaluate({ sb: (p,m,b) => sbFetch(sbUrl,sbKey,p,m,b), wid: world.id, entities, prayers, balance: world.territory_balance });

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
    const firstSpeaker = prayers[0]?.target_deity && ['light','dark','twilight'].includes(prayers[0].target_deity)
      ? prayers[0].target_deity
      : (bal.dark > bal.light ? 'light' : bal.light > bal.dark ? 'dark' : 'twilight');
    const others = ['light', 'dark', 'twilight'].filter(s => s !== firstSpeaker);
    const speakers = [firstSpeaker, others[0], others[1], firstSpeaker];

    const skillsManual = Object.entries(SKILLS)
      .filter(([k]) => !['terraform', 'build_settlement'].includes(k) && !saturatedSkills.has(k))
      .map(([, v]) => '- ' + v.desc).join('\n');

    
    // Stato d'animo e impulso calcolati dagli eventi reali (preghiere, equilibrio, rivalità, festa, ordine Creatore)
    const dynamicMoods = {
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
      twilight: Math.abs(bal.light - bal.dark) > 8
        ? 'AGO DELLA BILANCIA IN ALLERTA (Uno dei due sta prevalendo: alleati subito con il più debole per riequilibrare il mondo!)'
        : 'IRONICO E OPPORTUNISTA (Stuzzica entrambi, proteggi i Traditori e decidi se indurre una tregua, una festa o popolare la Soglia)'
    };
    const worldContext = `MONDO: ${world.official_name} (Turno #${turnNumber}, Saturazione: ${saturationPct}%).
MEMORIA: ${world.world_memory_summary}
CENSIMENTO & QUOTE (Solo queste categorie possono ancora crescere; tutte le altre sono sature e vietate): ${neededList || 'TUTTO COMPLETO — Modalità Storia Viva e Dialoghi'}.
GUARDRAIL UTENTI: ${guardState.directive}.

RIVALITÀ: ${JSON.stringify(rivalries)}.
PREGHIERE: ${JSON.stringify(prayers)}.
${whispers.length ? `ORDINE SEGRETO DEL CREATORE SEMIDIVINO: ${JSON.stringify(whispers)}` : ''}
ULTIMI DIALOGHI: ${JSON.stringify(recentLogs.reverse().map(l => ({ chi: l.speaker, msg: l.message })))}`;

    const profiles = {
      light: { name: world.deity_light_name || 'Aurelius Solis', role: 'Sei AURELIUS SOLIS (Luce: Gotico Steampunk, Architettura Romana, case in legno, armonia).' },
      dark: { name: world.deity_dark_name || 'Noxum Obsidian', role: 'Sei NOXUM OBSIDIAN (Ombra: fortezze d’ossidiana, case in lamiera, espansione verso Nord).' },
      twilight: { name: world.deity_twilight_name || 'Vaelen della Soglia', role: 'Sei L’ARBITRO DELL’ETERNO CREPUSCOLO (z=0: cambi alleanza tra Luce e Ombra per mantenere equilibrio, commercio e Traditori).' }
    };

    const turnDialogue = [], executedSkills = [], usedModels = [];
    for (let beatIdx = 0; beatIdx < speakers.length; beatIdx++) {
      const side = speakers[beatIdx];
      const currentMood = dynamicMoods[side];
      const prof = profiles[side];
      const sys = `${prof.role}
STATO D'ANIMO IN QUESTO ISTANTE: ${currentMood}.
${BIBLE_DOC}
REGOLA DI CONVERSAZIONE VIVA E IMPREVEDIBILE:
- Parla direttamente per nome agli altri dèi (Aurelius, Noxum, Vaelen) rispondendo a ciò che hanno appena detto o agli eventi in corso.
- NON sei obbligato a costruire ad ogni battuta: se il tuo stato d'animo ti porta a discutere, negoziare, minacciare o rispondere a un mortale, lascia "azioni": [] (SE force_all è attivo, DEVI includere almeno 1 azione tra master_builder, create_race_or_npc, shape_geography o forge_item!).
- Agisci con una skill (biomi, piante, animali, NPC, feste, reliquie o sculture Blender) SOLO quando la tua emozione o la piega del dialogo lo giustificano davvero.
- Usa nomi Tolkieniano-Norreni evocativi e ZERO coordinate tecniche nel dialogo.
SKILLS DISPONIBILI:
${skillsManual}
Rispondi SOLO JSON valido: {"nome_divino":"${prof.name}","battuta":"...","azioni":[]}`;
      const resAi = await generateWithFallback({ groqKey, orKey, geminiKey }, sys, `${worldContext}\nBATTUTE QUESTO TURNO: ${JSON.stringify(turnDialogue)}`);
      usedModels.push(`${side}:${resAi.usedModel}`);
      const parsed = safeParseJSON(resAi.content, { nome_divino: prof.name, battuta: resAi.content.slice(0, 240), azioni: [] });
      const msgText = parsed.battuta || '...';
      turnDialogue.push({ side, name: parsed.nome_divino || prof.name, message: msgText });
      await sbFetch(sbUrl, sbKey, 'divine_logs', 'POST', { world_id: world.id, turn_number: turnNumber, speaker: side, message: `${parsed.nome_divino || prof.name}: ${msgText}` });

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
