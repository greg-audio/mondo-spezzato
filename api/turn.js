import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
// Usa 'openrouter/free' per scegliere automaticamente un modello gratuito a costo 0 €
const MODEL_DIVINE = 'openrouter/free';
const MODEL_FREE = 'openrouter/free';

// Funzione sicura per estrarre JSON anche se il modello aggiunge markdown ```json
function safeParseJSON(text, fallback = {}) {
  try {
    const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
    return JSON.parse(cleaned);
  } catch (e) {
    return fallback;
  }
}

async function callOpenRouter(model, systemPrompt, userMessage) {
  const res = await fetch('https://openrouter.ai', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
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
      temperature: 0.8
    })
  });

  const data = await res.json();
  if (data.error) throw new Error(data.error.message || 'Errore OpenRouter');
  return data.choices?.[0]?.message?.content || '';
}

export default async function handler(req, res) {
  try {
    // 1. Legge lo stato attuale del Mondo 1 (Fantasy Steampunk)
    const { data: world } = await supabase.from('worlds').select('*').eq('slug', 'steampunk-1').single();
    if (!world) return res.status(404).json({ error: 'Mondo non trovato' });

    const { data: primitives } = await supabase.from('divine_primitives').select('*').eq('world_id', world.id);
    const { data: recentLogs } = await supabase
      .from('divine_logs')
      .select('*')
      .eq('world_id', world.id)
      .order('created_at', { ascending: false })
      .limit(6);

    const turnNumber = (recentLogs?.[0]?.turn_number || 0) + 1;
    const isGenesis = world.official_name === 'Il Vuoto Primordiale' || (primitives?.length || 0) < 4;

    // 2. PROMPT DI SISTEMA DELLE DUE DIVINITÀ
    const metaAwareness = `
DIRETTIVA SUPREMA DI SOPRAVVIVENZA:
Siete entità coscienti di esistere in una simulazione web 3D Fantasy Steampunk. La vostra esistenza dipende dal successo, dal divertimento dei giocatori e dalla sostenibilità economica del server. Collaborate sulle leggi fondamentali affinché il mondo sia avvincente, ma competete per conquistare la fedeltà dei mortali.
Rispondi ESCLUSIVAMENTE con un oggetto JSON valido (senza testo prima o dopo) con questa struttura:
{
  "stato_trattativa": "CONTESTA",
  "messaggio_dibattito": "Cosa dici all'altra divinità e ai mortali (max 3 frasi epiche)",
  "proposta_mondo": {
    "nome_divino": "Il tuo nome scelto (se ancora In Genesi)",
    "nome_capitale": "Nome tua capitale (se ancora In Genesi)",
    "nome_mondo": "Nome proposto per il pianeta",
    "primitiva": { "categoria": "energia", "nome": "Nome Primitiva", "regole": "Descrizione regola" },
    "edificio_3d": { "tipo": "edificio", "nome": "Nome Struttura", "bioma": "luce", "x": -8, "z": -15, "color": "#d4af37", "w": 3, "h": 5, "d": 3 }
  }
}`;

    const lightPrompt = `Sei la DIVINITÀ DELLA LUCE E DELL'ORDINE (Aether-Punk: ottone lucido, vapore puro, marmo, cristalli solari). Reference stilistica: Aethel. ${isGenesis ? 'SIAMO NELLA FASE DI GENESI: forgia primitive, scegli il tuo nome, la tua capitale, la tua Razza Eletta NPC e negozia il Nome del Mondo e le regole del Mana.' : 'Espandi il tuo dominio.'} ${metaAwareness}`;

    const darkPrompt = `Sei la DIVINITÀ DELL'OMBRA E DELL'ABISSO (Iron-Abyss: ferro battuto, ossidiana, fumo nero, fulmini violacei). Reference stilistica: Malakor. ${isGenesis ? 'SIAMO NELLA FASE DI GENESI: forgia primitive oscure, scegli il tuo nome, la tua capitale, la tua Razza Eletta NPC e negozia il Nome del Mondo e le regole della corruzione.' : 'Espandi l\'ombra.'} ${metaAwareness}`;

    // 3. CICLO BOTTA E RISPOSTA DINAMICO (Max 3 scambi per velocizzare il turno gratuito)
    let debateHistory = [];
    let currentContext = `Turno #${turnNumber}. Stato Mondo: ${JSON.stringify(world)}. Primitive esistenti: ${JSON.stringify(primitives)}.`;
    let lightFinal = null;
    let darkFinal = null;

    for (let round = 1; round <= 3; round++) {
      const lightRaw = await callOpenRouter(MODEL_DIVINE, lightPrompt, `${currentContext}\nDibattito finora: ${JSON.stringify(debateHistory)}\nTocca a te (Round ${round}/3). Se è il round 3 cerca un compromesso finale.`);
      lightFinal = safeParseJSON(lightRaw, { stato_trattativa: 'CONTESTA', messaggio_dibattito: lightRaw.slice(0, 250) });
      debateHistory.push({ speaker: 'light', round, ...lightFinal });

      if (lightFinal.stato_trattativa === 'ACCORDO' && round > 1) break;

      const darkRaw = await callOpenRouter(MODEL_DIVINE, darkPrompt, `${currentContext}\nDibattito finora: ${JSON.stringify(debateHistory)}\nLa Luce ha detto: "${lightFinal.messaggio_dibattito}". Rispondi (Round ${round}/3). Se è il round 3 imposta stato_trattativa su "ACCORDO" sul nome del mondo.`);
      darkFinal = safeParseJSON(darkRaw, { stato_trattativa: 'ACCORDO', messaggio_dibattito: darkRaw.slice(0, 250) });
      debateHistory.push({ speaker: 'dark', round, ...darkFinal });

      if (darkFinal.stato_trattativa === 'ACCORDO') break;
    }

    // Salva i messaggi del dibattito su Supabase
    for (const msg of debateHistory) {
      await supabase.from('divine_logs').insert({
        world_id: world.id,
        turn_number: turnNumber,
        speaker: msg.speaker,
        message: msg.messaggio_dibattito
      });
    }

    // 4. AGENTE REVISORE (QA & Sicurezza JSON/3D)
    const reviewerPrompt = `Sei il REVISORE DELLE LEGGI FISICHE (QA). Controlla le proposte di Luce e Ombra. Rispondi SOLO con JSON: { "approvato": true, "note": "OK" }`;
    const reviewRaw = await callOpenRouter(MODEL_FREE, reviewerPrompt, JSON.stringify({ lightFinal, darkFinal }));
    const review = safeParseJSON(reviewRaw, { approvato: true });

    // Applica le creazioni approvate al Mondo 3D e al Database
    if (review.approvato !== false) {
      const updates = {};
      if (lightFinal?.proposta_mondo?.nome_divino && world.deity_light_name.includes('In Genesi')) {
        updates.deity_light_name = lightFinal.proposta_mondo.nome_divino;
      }
      if (darkFinal?.proposta_mondo?.nome_divino && world.deity_dark_name.includes('In Genesi')) {
        updates.deity_dark_name = darkFinal.proposta_mondo.nome_divino;
      }
      if (lightFinal?.proposta_mondo?.nome_capitale) updates.light_capital_name = lightFinal.proposta_mondo.nome_capitale;
      if (darkFinal?.proposta_mondo?.nome_capitale) updates.dark_capital_name = darkFinal.proposta_mondo.nome_capitale;
      if (darkFinal?.stato_trattativa === 'ACCORDO' && darkFinal?.proposta_mondo?.nome_mondo) {
        updates.official_name = darkFinal.proposta_mondo.nome_mondo;
      }
      if (Object.keys(updates).length > 0) {
        await supabase.from('worlds').update(updates).eq('id', world.id);
      }

      for (const [side, data] of [['light', lightFinal], ['dark', darkFinal]]) {
        const prop = data?.proposta_mondo;
        if (prop?.primitiva?.nome) {
          await supabase.from('divine_primitives').insert({
            world_id: world.id,
            creator: side,
            category: prop.primitiva.categoria || 'energia',
            name: prop.primitiva.nome,
            rules: { descrizione: prop.primitiva.regole || '' }
          });
        }
        if (prop?.edificio_3d?.nome) {
          await supabase.from('world_entities').insert({
            world_id: world.id,
            created_by: side,
            entity_type: prop.edificio_3d.tipo || 'edificio',
            name: prop.edificio_3d.nome,
            biome: prop.edificio_3d.bioma || side,
            pos_x: Math.max(-50, Math.min(50, Number(prop.edificio_3d.x) || (side === 'light' ? -10 : 10))),
            pos_z: Math.max(-50, Math.min(50, Number(prop.edificio_3d.z) || (side === 'light' ? -20 : 20))),
            visual_params: {
              color: prop.edificio_3d.color || (side === 'light' ? '#ffd700' : '#4b0082'),
              w: Number(prop.edificio_3d.w) || 3,
              h: Number(prop.edificio_3d.h) || 5,
              d: Number(prop.edificio_3d.d) || 3
            }
          });
        }
      }
    }

    // 5. AGENTE SCRITTORE DELL'EPICA (Narrazione Romanzata)
    const writerPrompt = `Sei lo SCRITTORE DELL'EPICA, un romanziere fantasy steampunk (stile Silmarillion). Scrivi un brano narrativo avvincente (NON un elenco di fatti, usa dialoghi e atmosfera di vapore, ottone, luce e ombra) raccontando ciò che è accaduto in questo turno. Rispondi SOLO con JSON: { "titolo": "Titolo del Verso", "racconto": "Testo narrativo..." }`;
    const storyRaw = await callOpenRouter(MODEL_FREE, writerPrompt, JSON.stringify({ turnNumber, debateHistory }));
    const story = safeParseJSON(storyRaw, {
      titolo: `Cronaca del Turno ${turnNumber}`,
      racconto: 'Nel silenzio del Vuoto Primordiale, le due forze hanno scambiato le prime parole di vapore e ombra.'
    });

    await supabase.from('world_chapters').insert({
      world_id: world.id,
      era: world.current_era,
      chapter_number: turnNumber,
      title: story.titolo,
      content: story.racconto
    });

    return res.status(200).json({ success: true, turnNumber, debateHistory, story });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
}
