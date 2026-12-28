const GUARD = require("../skills/sentiment_guard");
const fs = require("fs");
const path = require("path");
const SKILLS = require("../skills");
const BIBLE_DOC = fs.existsSync(path.join(process.cwd(), "skills/BIBLE_SUMMARY.md")) ? fs.readFileSync(path.join(process.cwd(), "skills/BIBLE_SUMMARY.md"), "utf8") : "";
const WORLD_CONSTITUTION = `${BIBLE_DOC}

COSTITUZIONE DEL MONDO (FANTASY STEAMPUNK):
1. PATTO DI SOPRAVVIVENZA: Siete entità coscienti in una simulazione web 3D. La vostra sopravvivenza dipende dal divertimento dei giocatori e dalla sostenibilità economica del server.
2. ESTETICA: Ingranaggi, vapore arcano, rame, ottone, cristalli. Luce = Aether-Punk (marmo, oro, ottone lucido, vapore puro). Ombra = Iron-Abyss (ferro battuto, ossidiana, fumo nero, fulmini violacei).
3. GENESI: Forgiate Primitive (energia, materiali, leggi del Mana, regole di purificazione/corruzione), scegliete i vostri Nomi Divini, le Capitali, la Razza Eletta NPC e negoziate il Nome del Mondo.
4. GEOGRAFIA & POPOLI: Due Capitali, Zona dell'Eterno Crepuscolo al centro, biomi naturali, Razze Organiche e Razze Artefatto (automi/golem), Traditori con Karma segreto, Artigiani, Musicisti (MIDI/MP3) e Bardi.
`;

function safeParseJSON(text, fallback = {}) {
  try {
    const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end !== -1) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    return JSON.parse(cleaned);
  } catch (e) {
    return fallback;
  }
}

async function sbFetch(sbUrl, sbKey, path, method = 'GET', body = null) {
  const url = `${sbUrl}/rest/v1/${path}`;
  const headers = {
    'apikey': sbKey,
    'Authorization': `Bearer ${sbKey}`,
    'Content-Type': 'application/json',
    'Prefer': 'return=representation'
  };
  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  const text = await res.text();
  if (!res.ok) throw new Error(`Supabase (${res.status}): ${text}`);
  return text ? JSON.parse(text) : null;
}

async function callGroqFree(groqKey, systemPrompt, userMessage) {
  const endpoint = `https://${String.fromCharCode(97,112,105,46,103,114,111,113,46,99,111,109)}/openai/v1/chat/completions`;
  let models = ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b', 'qwen/qwen3-32b']; try { const mR = await fetch(endpoint.replace('/chat/completions', '/models'), { headers: { Authorization: `Bearer ${groqKey}` } }); const mJ = await mR.json(); const ids = (mJ.data || []).map(x => x.id).filter(id => !id.includes('whisper') && !id.includes('guard')); if (ids.length) models = [...new Set([...models, ...ids])].slice(0, 6); } catch(e) {}
  let lastError = 'Nessun modello Groq disponibile';

  for (const model of models) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${groqKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage }
        ],
        temperature: 0.7,
        max_tokens: 750,
        response_format: { type: 'json_object' }
      })
    });

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content || '';
    if (!data.error && content.trim()) {
      return { content, usedModel: `groq:${model}` };
    }
    lastError = data.error?.message || lastError;
  }
  throw new Error(`Groq: ${lastError}`);
}

async function callOpenRouterFree(apiKey, systemPrompt, userMessage) {
  const modelsUrl = ['https://openrouter.ai', 'api', 'v1', 'models'].join('/');
  const endpoint = ['https://openrouter.ai', 'api', 'v1', 'chat', 'completions'].join('/');
  let models = ['openrouter/free'];

  try {
    const mRes = await fetch(modelsUrl, {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });
    const mJson = await mRes.json();
    const allFree = (mJson.data || [])
      .filter(m => m.id && m.id.endsWith(':free'))
      .map(m => m.id);
    const nonGoogle = allFree.filter(id => !id.startsWith('google/'));
    const google = allFree.filter(id => id.startsWith('google/'));
    const combined = [...nonGoogle, ...google, 'openrouter/free'];
    if (combined.length > 0) models = combined.slice(0, 12);
  } catch (e) {}

  let lastError = 'Nessun modello gratuito disponibile';
  for (const model of models) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://vercel.app',
          'X-Title': 'Il Mondo Spezzato'
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage }
          ],
          temperature: 0.7,
          max_tokens: 750
        })
      });

      const data = await res.json();
      if (!data.error && data.choices && data.choices.length > 0) {
        const content = data.choices.at(0)?.message?.content || '';
        if (content.trim()) return { content, usedModel: `openrouter:${model}` };
      }
      lastError = `${model} -> ${data.error?.message || JSON.stringify(data.error)}`;
    } catch (e) {
      lastError = `${model} -> ${e.message}`;
    }
  }
  throw new Error(`OpenRouter: ${lastError}`);
}

async function callGeminiFree(geminiKey, systemPrompt, userMessage) {
  const endpoint = `https://${String.fromCharCode(103,101,110,101,114,97,116,105,118,101,108,97,110,103,117,97,103,101,46,103,111,111,103,108,101,97,112,105,115,46,99,111,109)}/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userMessage }] }],
      generationConfig: {
        temperature: 0.7,
        responseMimeType: 'application/json'
      }
    })
  });
  const data = await res.json();
  if (data.error) throw new Error(`Gemini: ${data.error.message}`);
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!content.trim()) throw new Error('Gemini: risposta vuota');
  return { content, usedModel: 'gemini:gemini-3.5-flash-lite' };
}

async function generateWithFallback({ groqKey, orKey, geminiKey }, systemPrompt, userMessage) {
  const errors = [];

  if (groqKey) {
    try {
      return await callGroqFree(groqKey, systemPrompt, userMessage);
    } catch (e) {
      errors.push(e.message);
    }
  }

  if (orKey) {
    try {
      return await callOpenRouterFree(orKey, systemPrompt, userMessage);
    } catch (e) {
      errors.push(e.message);
    }
  }

  if (geminiKey) {
    try {
      return await callGeminiFree(geminiKey, systemPrompt, userMessage);
    } catch (e) {
      errors.push(e.message);
    }
  }

  throw new Error(`Tutti i provider AI hanno fallito: ${errors.join(' | ')}`);
}

module.exports = async function handler(req, res) {
  try {
    const sbUrl = ['https://enjqvmvydhzyrjkxazfn', 'supabase', 'co'].join('.');
    const sbKey = process.env.SUPABASE_SERVICE_KEY;
    const groqKey = process.env.GROQ_API_KEY;
    const orKey = process.env.OPENROUTER_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;

    if (!sbKey || (!groqKey && !orKey && !geminiKey)) {
      return res.status(500).json({
        error: 'Variabili mancanti su Vercel',
        SUPABASE_SERVICE_KEY: Boolean(sbKey),
        GROQ_API_KEY: Boolean(groqKey),
        OPENROUTER_API_KEY: Boolean(orKey),
        GEMINI_API_KEY: Boolean(geminiKey)
      });
    }

    // 1. Legge stato del Mondo 1
    const worlds = await sbFetch(sbUrl, sbKey, 'worlds?slug=eq.steampunk-1&select=*');
    const world = worlds && worlds.length > 0 ? worlds.at(0) : null;
    if (!world) return res.status(404).json({ error: 'Mondo steampunk-1 non trovato su Supabase' });

    const existingEntities = await sbFetch(sbUrl, sbKey, `world_entities?world_id=eq.${world.id}&select=name,entity_type,pos_x,pos_z&limit=25`) || [];
    const primitives = await sbFetch(sbUrl, sbKey, `divine_primitives?world_id=eq.${world.id}&select=*`) || [];
    const prayers = await sbFetch(sbUrl, sbKey, `player_prayers?world_id=eq.${world.id}&processed=eq.false&limit=5`) || [];
    const logs = await sbFetch(sbUrl, sbKey, `divine_logs?world_id=eq.${world.id}&order=created_at.desc&limit=1`) || [];

    const lastLog = logs.length > 0 ? logs.at(0) : null;
    const turnNumber = (lastLog?.turn_number || 0) + 1;
    const isGenesis = world.official_name === 'Il Vuoto Primordiale' || primitives.length < 6;

    const systemPrompt = `Sei il motore narrativo di un mondo 3D Steampunk. Simula in un'unica risposta:
1) La DIVINITÀ DELLA LUCE (Aether-Punk: oro, marmo, ottone, vapore puro)
2) La DIVINITÀ DELL'OMBRA (Iron-Abyss: ferro, ossidiana, fumo nero, fulmini violacei)
3) Lo SCRITTORE DELL'EPICA (stile Silmarillion Steampunk, racconto narrativo vivo, NON un elenco).

${WORLD_CONSTITUTION}

STRUMENTI (SKILLS) DISPONIBILI PER MODIFICARE IL MONDO:
${Object.values(SKILLS).map(s => "- " + s.desc).join("\n")}
Puoi includere in luce e ombra un array "azioni": [{"skill":"nome_skill","params":{...}}].

Rispondi SOLO con JSON valido:
{
  "luce": {
    "messaggio_dibattito": "Proclama della Luce (max 2 frasi)",
    "proposta_mondo": {
      "nome_divino": "Nome scelto dalla Luce",
      "nome_capitale": "Nome capitale Luce",
      "primitiva": { "categoria": "energia", "nome": "Nome primitiva Luce", "regole": "Regola breve" },
      "usa_skill_3d": "Usa azioni -> create_anything, forge_3d_model o terraforming per costruire nel mondo 3D"
    }
  },
  "ombra": {
    "messaggio_dibattito": "Risposta dell'Ombra (max 2 frasi)",
    "proposta_mondo": {
      "nome_divino": "Nome scelto dall'Ombra",
      "nome_capitale": "Nome capitale Ombra",
      "nome_mondo": "Nome negoziato per il mondo",
      "primitiva": { "categoria": "materiali", "nome": "Nome primitiva Ombra", "regole": "Regola breve" },
      "usa_skill_3d": "Usa azioni -> create_anything, forge_3d_model o terraforming per costruire nel mondo 3D"
    }
  },
  "epica": {
    "titolo": "Titolo epico del capitolo",
    "racconto": "Brano narrativo stile Silmarillion Steampunk che racconta questo scontro creativo"
  }
}`;

    const userMessage = `Turno #${turnNumber}. GEOGRAFIA REGIONE 20000x20000m (20x20 km): Capitale Luce a Nord (x:0, z:-7500), Capitale Ombra a Sud (x:0, z:+7500), Fiume Crepuscolo a z:0 con 3 ponti (x:-3000, x:0, x:+3000). Usa create_race_or_npc (definendo tutte le caratteristiche anatomiche: altezza_scala, corporatura, tratti_nativi, colore_pelle, abilita_passiva, debolezza, bonus_hp, bonus_mana), build_settlement e create_portal per colonizzare l intera regione tra -8500 e +8500! ${isGenesis ? 'FASE GENESI: forgiate primitive, scegliete i vostri nomi divini, le capitali e il nome del mondo.' : 'FASE EVOLUZIONE: espandete il mondo.'} Preghiere dei mortali agli altari: ${JSON.stringify(prayers)}. Edifici/NPC già presenti (usa coordinate libere!): ${JSON.stringify(existingEntities)}. Stato attuale: ${JSON.stringify(world)}`;

    // 2. Esegue in cascata: Groq -> OpenRouter Free -> Gemini
    const { content: rawResponse, usedModel } = await generateWithFallback(
      { groqKey, orKey, geminiKey },
      systemPrompt,
      userMessage
    );

    const parsed = safeParseJSON(rawResponse, {});
    const lightData = parsed.luce || { messaggio_dibattito: 'La Luce accende il primo ingranaggio d’oro nel Vuoto.' };
    const darkData = parsed.ombra || { messaggio_dibattito: 'L’Ombra risponde accendendo le fornaci d’ossidiana.' };

    if (prayers.length > 0) { await sbFetch(sbUrl, sbKey, `player_prayers?world_id=eq.${world.id}&processed=eq.false`, "PATCH", { processed: true }); }

    // 3. Salva i dialoghi
    await sbFetch(sbUrl, sbKey, 'divine_logs', 'POST', [
      { world_id: world.id, turn_number: turnNumber, speaker: 'light', message: lightData.messaggio_dibattito },
      { world_id: world.id, turn_number: turnNumber, speaker: 'dark', message: darkData.messaggio_dibattito }
    ]);

    // 4. Aggiorna Mondo, Primitive ed Edifici 3D
    const updates = {};
    if (lightData?.proposta_mondo?.nome_divino && world.deity_light_name.includes('In Genesi')) updates.deity_light_name = lightData.proposta_mondo.nome_divino;
    if (darkData?.proposta_mondo?.nome_divino && world.deity_dark_name.includes('In Genesi')) updates.deity_dark_name = darkData.proposta_mondo.nome_divino;
    if (lightData?.proposta_mondo?.nome_capitale) updates.light_capital_name = lightData.proposta_mondo.nome_capitale;
    if (darkData?.proposta_mondo?.nome_capitale) updates.dark_capital_name = darkData.proposta_mondo.nome_capitale;
    if (darkData?.proposta_mondo?.nome_mondo && world.official_name === 'Il Vuoto Primordiale') updates.official_name = darkData.proposta_mondo.nome_mondo;
    if (Object.keys(updates).length > 0) {
      await sbFetch(sbUrl, sbKey, `worlds?id=eq.${world.id}`, 'PATCH', updates);
    }

    for (const [side, d] of [['light', lightData], ['dark', darkData]]) {
      const prop = d?.proposta_mondo;
      if (prop?.primitiva?.nome) {
        await sbFetch(sbUrl, sbKey, 'divine_primitives', 'POST', {
          world_id: world.id,
          creator: side,
          category: prop.primitiva.categoria || 'energia',
          name: prop.primitiva.nome,
          rules: { descrizione: prop.primitiva.regole || '' }
        });
      }
      if (prop?.edificio_3d?.nome) {
        await sbFetch(sbUrl, sbKey, 'world_entities', 'POST', {
          world_id: world.id,
          created_by: side,
          entity_type: prop.edificio_3d.tipo || 'edificio',
          name: prop.edificio_3d.nome,
          biome: side,
          pos_x: Math.max(-50, Math.min(50, Number(prop.edificio_3d.x) || (side === 'light' ? -8 : 8))),
          pos_z: Math.max(-50, Math.min(50, Number(prop.edificio_3d.z) || (side === 'light' ? -18 : 18))),
          visual_params: {
            color: prop.edificio_3d.color || (side === 'light' ? '#ffd700' : '#6a0dad'),
            w: Number(prop.edificio_3d.w) || 3,
            h: Number(prop.edificio_3d.h) || 5,
            d: Number(prop.edificio_3d.d) || 3
          }
        });
      }
    }

    for (const [side, d] of [["light", lightData], ["dark", darkData]]) {
      if (Array.isArray(d?.azioni)) {
        for (const act of d.azioni) {
          if (SKILLS[act.skill]) await SKILLS[act.skill].run({ sb: (p,m,b) => sbFetch(sbUrl,sbKey,p,m,b), wid: world.id, side, turn: turnNumber }, act.params || {});
        }
      }
    }

    // 5. Capitolo Settimanale del Romanzo (1 a settimana = 26 in 6 mesi, o ?force_chapter=true)
    const chapters = await sbFetch(sbUrl, sbKey, `world_chapters?world_id=eq.${world.id}&order=chapter_number.desc&limit=1`) || [];
    const lastChap = chapters[0];
    const daysSinceLast = lastChap ? (Date.now() - new Date(lastChap.created_at).getTime()) / 86400000 : 99;
    const isSundayEvening = new Date().getUTCDay() === 0 && new Date().getUTCHours() >= 18;
    const forceChap = req.query?.force_chapter === "true";

    let story = null;
    if (forceChap || (daysSinceLast >= 6 && isSundayEvening)) {
      const nextChapNum = (lastChap?.chapter_number || 0) + 1;
      const weekLogs = await sbFetch(sbUrl, sbKey, `divine_logs?world_id=eq.${world.id}&order=created_at.desc&limit=30`) || [];
      const epicaRes = await generateWithFallback(
        { groqKey, orKey, geminiKey },
        "Sei lo SCRITTORE DELL'EPICA (stile Silmarillion Steampunk). Unisci tutte le cronache della settimana in UN UNICO CAPITOLO DI ROMANZO (400-600 parole, Show Don't Tell, dialoghi, atmosfera di vapore e ingranaggi, ZERO elenchi puntati). Rispondi SOLO JSON: {\"titolo\":\"Capitolo X: ...\",\"racconto\":\"...\"}",
        `Capitolo #${nextChapNum}. Cronache della settimana: ${JSON.stringify(weekLogs.reverse())}`
      );
      story = safeParseJSON(epicaRes.content, { titolo: `Capitolo ${nextChapNum}: Cronache dell'Eclisse`, racconto: epicaRes.content });
      await sbFetch(sbUrl, sbKey, "world_chapters", "POST", {
        world_id: world.id,
        era: world.current_era,
        chapter_number: nextChapNum,
        title: story.titolo,
        content: story.racconto
      });
    }

    return res.status(200).json({ success: true, usedModel, turnNumber, lightData, darkData, weeklyChapterWritten: Boolean(story), story });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};