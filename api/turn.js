const WORLD_CONSTITUTION = `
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

async function getLiveFreeModels(apiKey) {
  try {
    const modelsUrl = ['https://openrouter.ai', 'api', 'v1', 'models'].join('/');
    const res = await fetch(modelsUrl, {
      headers: { 'Authorization': `Bearer ${apiKey}` }
    });
    const json = await res.json();
    const allFree = (json.data || [])
      .filter(m => m.id && m.id.endsWith(':free'))
      .map(m => m.id);

    // Mette prima i modelli non-Google (es. Meta Llama, Qwen, Mistral, DeepSeek) che hanno meno coda
    const nonGoogle = allFree.filter(id => !id.startsWith('google/'));
    const google = allFree.filter(id => id.startsWith('google/'));
    const combined = [...nonGoogle, ...google, 'openrouter/free'];
    if (combined.length > 0) return combined.slice(0, 15);
  } catch (e) {}
  return ['openrouter/free'];
}

async function callOpenRouterFree(apiKey, models, systemPrompt, userMessage) {
  const endpoint = ['https://openrouter.ai', 'api', 'v1', 'chat', 'completions'].join('/');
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
        if (content.trim()) return { content, usedModel: model };
      }
      lastError = `${model} -> ${data.error?.message || JSON.stringify(data.error)}`;
    } catch (e) {
      lastError = `${model} -> ${e.message}`;
    }
  }
  throw new Error(`OpenRouter Free: ${lastError}`);
}

module.exports = async function handler(req, res) {
  try {
    const sbUrl = ['https://enjqvmvydhzyrjkxazfn', 'supabase', 'co'].join('.');
    const sbKey = process.env.SUPABASE_SERVICE_KEY;
    const orKey = process.env.OPENROUTER_API_KEY;

    if (!sbKey || !orKey) {
      return res.status(500).json({
        error: 'Variabili mancanti su Vercel',
        SUPABASE_SERVICE_KEY: Boolean(sbKey),
        OPENROUTER_API_KEY: Boolean(orKey)
      });
    }

    const freeModels = await getLiveFreeModels(orKey);

    // 1. Legge stato del Mondo 1
    const worlds = await sbFetch(sbUrl, sbKey, 'worlds?slug=eq.steampunk-1&select=*');
    const world = worlds && worlds.length > 0 ? worlds.at(0) : null;
    if (!world) return res.status(404).json({ error: 'Mondo steampunk-1 non trovato su Supabase' });

    const primitives = await sbFetch(sbUrl, sbKey, `divine_primitives?world_id=eq.${world.id}&select=*`) || [];
    const logs = await sbFetch(sbUrl, sbKey, `divine_logs?world_id=eq.${world.id}&order=created_at.desc&limit=1`) || [];

    const lastLog = logs.length > 0 ? logs.at(0) : null;
    const turnNumber = (lastLog?.turn_number || 0) + 1;
    const isGenesis = world.official_name === 'Il Vuoto Primordiale' || primitives.length < 6;

    const systemPrompt = `Sei il motore narrativo di un mondo 3D Steampunk. Simula in un'unica risposta:
1) La DIVINITÀ DELLA LUCE (Aether-Punk: oro, marmo, ottone, vapore puro)
2) La DIVINITÀ DELL'OMBRA (Iron-Abyss: ferro, ossidiana, fumo nero, fulmini violacei)
3) Lo SCRITTORE DELL'EPICA (stile Silmarillion Steampunk, racconto narrativo vivo, NON un elenco).

${WORLD_CONSTITUTION}

Rispondi SOLO con JSON valido:
{
  "luce": {
    "messaggio_dibattito": "Proclama della Luce (max 2 frasi)",
    "proposta_mondo": {
      "nome_divino": "Nome scelto dalla Luce",
      "nome_capitale": "Nome capitale Luce",
      "primitiva": { "categoria": "energia", "nome": "Nome primitiva Luce", "regole": "Regola breve" },
      "edificio_3d": { "tipo": "edificio", "nome": "Nome struttura Luce", "x": -8, "z": -15, "color": "#d4af37", "w": 3, "h": 5, "d": 3 }
    }
  },
  "ombra": {
    "messaggio_dibattito": "Risposta dell'Ombra (max 2 frasi)",
    "proposta_mondo": {
      "nome_divino": "Nome scelto dall'Ombra",
      "nome_capitale": "Nome capitale Ombra",
      "nome_mondo": "Nome negoziato per il mondo",
      "primitiva": { "categoria": "materiali", "nome": "Nome primitiva Ombra", "regole": "Regola breve" },
      "edificio_3d": { "tipo": "edificio", "nome": "Nome struttura Ombra", "x": 8, "z": 15, "color": "#6a0dad", "w": 3, "h": 5, "d": 3 }
    }
  },
  "epica": {
    "titolo": "Titolo epico del capitolo",
    "racconto": "Brano narrativo stile Silmarillion Steampunk che racconta questo scontro creativo"
  }
}`;

    const userMessage = `Turno #${turnNumber}. ${isGenesis ? 'FASE GENESI: forgiate primitive, scegliete i vostri nomi divini, le capitali e il nome del mondo.' : 'FASE EVOLUZIONE: espandete il mondo.'} Stato attuale: ${JSON.stringify(world)}`;

    // 2. Unica chiamata gratuita a OpenRouter
    const { content: rawResponse, usedModel } = await callOpenRouterFree(orKey, freeModels, systemPrompt, userMessage);
    const parsed = safeParseJSON(rawResponse, {});

    const lightData = parsed.luce || { messaggio_dibattito: 'La Luce accende il primo ingranaggio d’oro nel Vuoto.' };
    const darkData = parsed.ombra || { messaggio_dibattito: 'L’Ombra risponde accendendo le fornaci d’ossidiana.' };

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

    // 5. Salva il Capitolo dell'Epica
    const story = parsed.epica || {
      titolo: `Capitolo ${turnNumber}: La Prima Scintilla`,
      racconto: `${lightData.messaggio_dibattito} Ma dall'abisso giunse la risposta: ${darkData.messaggio_dibattito}`
    };

    await sbFetch(sbUrl, sbKey, 'world_chapters', 'POST', {
      world_id: world.id,
      era: world.current_era,
      chapter_number: turnNumber,
      title: story.titolo,
      content: story.racconto
    });

    return res.status(200).json({ success: true, usedModel, turnNumber, lightData, darkData, story });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
