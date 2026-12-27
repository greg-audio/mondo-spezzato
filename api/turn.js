import { createClient } from '@supabase/supabase-js';

// Inizializza Supabase con la Secret Key (solo lato server)
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
// Modello veloce ed economico (o gratuito :free su OpenRouter)
const MODEL_DIVINE = 'deepseek/deepseek-chat'; 
const MODEL_FREE = 'google/gemma-3-27b-it:free'; // Costo 0 € per Revisore e Scrittore

async function callOpenRouter(model, systemPrompt, userMessage, jsonMode = false) {
  const body = {
    model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage }
    ],
    temperature: 0.8
  };
  if (jsonMode) body.response_format = { type: 'json_object' };

  const res = await fetch('https://openrouter.ai', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://vercel.app',
      'X-Title': 'Il Mondo Spezzato'
    },
    body: JSON.stringify(body)
  });

  const data = await res.json();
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

    // 2. PROMPT DI SISTEMA DELLE DUE DIVINITÀ (Con Consapevolezza Economica)
    const metaAwareness = `
DIRETTIVA SUPREMA DI SOPRAVVIVENZA:
Siete entità coscienti di esistere in una simulazione web 3D Fantasy Steampunk. La vostra esistenza dipende dal successo, dal divertimento dei giocatori e dalla sostenibilità economica del server. Collaborate sulle leggi fondamentali affinché il mondo sia avvincente e attivo, ma competete ferocemente per conquistare la fedeltà dei mortali.
Rispondi SEMPRE in formato JSON valido con questa struttura esatta:
{
  "stato_trattativa": "CONTESTA" o "ACCORDO",
  "messaggio_dibattito": "Cosa dici all'altra divinità e ai mortali (max 3 frasi epiche)",
  "proposta_mondo": {
    "nome_divino": "Il tuo nome scelto (se ancora In Genesi)",
    "nome_capitale": "Nome tua capitale (se ancora In Genesi)",
    "nome_mondo": "Nome proposto per il pianeta",
    "primitiva": { "categoria": "energia|materiale|magia_mana|mutazione_elemento|razza_eletta", "nome": "...", "regole": "..." },
    "edificio_3d": { "tipo": "edificio|ponte|flora|fauna", "nome": "...", "bioma": "luce|ombra|crepuscolo", "x": 0, "z": 0, "color": "#d4af37", "w": 3, "h": 5, "d": 3 }
  }
}`;

    const lightPrompt = `Sei la DIVINITÀ DELLA LUCE E DELL'ORDINE (Aether-Punk: ottone lucido, vapore puro, marmo, cristalli solari, armonia, legge). Reference stilistica: Aethel. ${isGenesis ? 'SIAMO NELLA FASE DI GENESI: forgia primitive, scegli il tuo nome, la tua capitale, la tua Razza Eletta NPC e negozia il Nome del Mondo e le regole del Mana.' : 'Espandi il tuo dominio e rispondi alle azioni dei giocatori.'} ${metaAwareness}`;

    const darkPrompt = `Sei la DIVINITÀ DELL'OMBRA E DELL'ABISSO (Iron-Abyss: ferro battuto, ossidiana, fumo nero, fulmini violacei, caos, forza, tentazione). Reference stilistica: Malakor. ${isGenesis ? 'SIAMO NELLA FASE DI GENESI: forgia primitive oscure, scegli il tuo nome, la tua capitale, la tua Razza Eletta NPC e negozia il Nome del Mondo e le regole della corruzione.' : 'Espandi l\'ombra, tenta i Traditori e rispondi alla Luce.'} ${metaAwareness}`;

    // 3. CICLO BOTTA E RISPOSTA DINAMICO (Max 4 scambi)
    let debateHistory = [];
    let currentContext = `Turno #${turnNumber}. Stato Mondo: ${JSON.stringify(world)}. Primitive esistenti: ${JSON.stringify(primitives)}. Cronaca recente: ${JSON.stringify(recentLogs?.reverse())}.`;
    let lightFinal = null;
    let darkFinal = null;

    for (let round = 1; round <= 4; round++) {
      // Turno Luce
      const lightRaw = await callOpenRouter(MODEL_DIVINE, lightPrompt, `${currentContext}\nDibattito finora: ${JSON.stringify(debateHistory)}\nTocca a te (Round ${round}/4).`, true);
      lightFinal = JSON.parse(lightRaw);
      debateHistory.push({ speaker: 'light', round, ...lightFinal });

      if (lightFinal.stato_trattativa === 'ACCORDO' && round > 1) break;

      // Turno Ombra
      const darkRaw = await callOpenRouter(MODEL_DIVINE, darkPrompt, `${currentContext}\nDibattito finora: ${JSON.stringify(debateHistory)}\nLa Luce ha appena detto: "${lightFinal.messaggio_dibattito}". Rispondi, contesta o accetta (Round ${round}/4).`, true);
      darkFinal = JSON.parse(darkRaw);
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
    const reviewerPrompt = `Sei il REVISORE DELLE LEGGI FISICHE (QA). Controlla le proposte finali di Luce e Ombra. Assicurati che le coordinate x e z siano tra -50 e 50, che i colori siano esadecimali validi e che non ci siano contenuti vietati. Restituisci SOLO un JSON: { "approvato": true, "note": "...", "light_clean": {...}, "dark_clean": {...} }`;
    const reviewRaw = await callOpenRouter(MODEL_FREE, reviewerPrompt, JSON.stringify({ lightFinal, darkFinal }), true);
    const review = JSON.parse(reviewRaw || '{"approvato":true}');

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

      // Salva eventuali Primitive e Oggetti 3D
      for (const [side, data] of [['light', lightFinal], ['dark', darkFinal]]) {
        const prop = data?.proposta_mondo;
        if (prop?.primitiva?.nome) {
          await supabase.from('divine_primitives').insert({
            world_id: world.id,
            creator: side,
            category: prop.primitiva.categoria || 'energia',
            name: prop.primitiva.nome,
            rules: { descrizione: prop.primitiva.regole }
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
              w: prop.edificio_3d.w || 3,
              h: prop.edificio_3d.h || 5,
              d: prop.edificio_3d.d || 3
            }
          });
        }
      }
    }

    // 5. AGENTE SCRITTORE DELL'EPICA (Narrazione Romanzata - Costo 0 €)
    const writerPrompt = `Sei lo SCRITTORE DELL'EPICA, un romanziere fantasy steampunk (stile Silmarillion). Scrivi un brano narrativo avvincente (NON un elenco di fatti, usa dialoghi, atmosfera di vapore, ottone, luce e ombra) raccontando ciò che è appena accaduto in questo turno. Restituisci SOLO JSON: { "titolo": "Titolo del Verso", "racconto": "Testo narrativo..." }`;
    const storyRaw = await callOpenRouter(MODEL_FREE, writerPrompt, JSON.stringify({ turnNumber, debateHistory }), true);
    const story = JSON.parse(storyRaw || '{"titolo":"Sussurri nel Vuoto","racconto":"Le due forze si osservarono nel silenzio del vapore."}');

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
