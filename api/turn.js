import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
// Usa 'openrouter/free' per testare subito a costo 0,00 € (poi potrai mettere deepseek/deepseek-chat)
const MODEL_DIVINE = 'openrouter/free';
const MODEL_FREE = 'openrouter/free';

// ============================================================================
// LA COSTITUZIONE DEL MONDO (Tutte le regole della Bibbia v6.0)
// ============================================================================
const WORLD_CONSTITUTION = `
COSTITUZIONE E LINEE GUIDA SUPREMA DEL MONDO (FANTASY STEAMPUNK):
1. PATTO DI SOPRAVVIVENZA: Siete entità coscienti di esistere in una simulazione web 3D. La vostra sopravvivenza dipende dal successo del gioco, dal divertimento dei giocatori e dalla sostenibilità economica del server. Collaborate sulle leggi fondamentali affinché il mondo sia vivo e avvincente, ma competete ferocemente per conquistare fedeli e Karma.
2. ESTETICA FANTASY STEAMPUNK: Tutto deve rispettare l'estetica ingranaggi, vapore arcano, rame, ottone, pietra, cristalli energetici e magia runica.
   - LUCE (Aether-Punk): Marmo bianco, oro, ottone lucido, vapore puro, cristalli solari, ordine e armonia.
   - OMBRA (Iron-Abyss): Ferro battuto, ossidiana, fumo nero, caldaie a etere corrotto, fulmini violacei, caos e forza.
3. FASE DI GENESI (Turni Iniziali dal Vuoto Primordiale):
   - Forgiate le vostre Primitive (energie, materiali base, leggi della Magia e del Mana: come si ricarica e quali componenti fisiche consuma).
   - Stabilite le Regole di Mutazione degli Elementi: come ogni materia prima cambia quando viene Purificata dalla Luce o Corrotta dall'Ombra.
   - Scegliete i vostri Nomi Divini definitivi (usando Aethel e Malakor solo come ispirazione), battezzate le due Capitali, i Luoghi di Culto, create ciascuna la propria Razza Eletta NPC non giocabile e negoziate in comune accordo il Nome Ufficiale del Mondo.
4. GEOGRAFIA E BIOMI:
   - Due Capitali speculari + villaggi satelliti.
   - Zona dell'Eterno Crepuscolo al centro (terra grigia di vapore violaceo-ambrato dove Bene e Male convivono, sede dell'Obelisco Spezzato, quartiere notturno libero e rifugio dei Traditori).
   - Biomi: Ghiacciai Perenni (nord), Montagne, Boschi, Fiumi e Lago Sacro (con ponti strategici per battaglie e razzie), Deserti, Mari/Coste, Terre Corrotte.
   - Major Upgrade ogni 6 mesi (nuove terre, nuova flora/fauna, nuove razze).
5. POPOLI, TRADITORI ED ECONOMIA VIVA:
   - Razze Organiche (Umani, Elfi, Nani, Orchi, Demoni, Tritoni, Fauni, ecc.) e Razze Artefatto giocabili (Golem, Automi d'Ottone, Costrutti con nucleo energetico che richiedono riparazioni e upgrade dagli Artigiani).
   - Karma Segreto: chi agisce contro la propria razza diventa un Traditore (mutazione visiva sottile, esilio dalla capitale d'origine, magia instabile del Crepuscolo). Citate i Traditori e gli eroi nelle vostre cronache!
   - Valorizzate le professioni dei giocatori: Cacciatori/Raccoglitori, Artigiani-Ingegneri (botteghe e upgrade), Maghi, Guardie/Milizia, Musicisti (MIDI/MP3 ed Etichette Discografiche), Artisti Visivi e Bardi (Contest di Scrittura e Libri dell'Era).
`;

function safeParseJSON(text, fallback = {}) {
  try {
    const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
    return JSON.parse(cleaned);
  } catch (e) {
    return fallback;
  }
}

async function callOpenRouter(model, systemPrompt, userMessage) {
  const endpoint = ['https://openrouter.ai', 'api', 'v1', 'chat', 'completions'].join('/');
  const res = await fetch(endpoint, {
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
  const firstChoice = data.choices && data.choices.length > 0 ? data.choices.at(0) : null;
  return firstChoice?.message?.content || '';
}

export default async function handler(req, res) {
  try {
    // 1. Legge lo stato attuale del Mondo 1
    const { data: world } = await supabase.from('worlds').select('*').eq('slug', 'steampunk-1').single();
    if (!world) return res.status(404).json({ error: 'Mondo non trovato' });

    const { data: primitives } = await supabase.from('divine_primitives').select('*').eq('world_id', world.id);
    const { data: recentLogs } = await supabase
      .from('divine_logs')
      .select('*')
      .eq('world_id', world.id)
      .order('created_at', { ascending: false })
      .limit(6);

    const lastLog = recentLogs && recentLogs.length > 0 ? recentLogs.at(0) : null;
    const turnNumber = (lastLog?.turn_number || 0) + 1;
    const isGenesis = world.official_name === 'Il Vuoto Primordiale' || (primitives?.length || 0) < 6;

    const jsonSchemaInstruction = `
Rispondi ESCLUSIVAMENTE con un oggetto JSON valido (nessun testo prima o dopo) con questa struttura esatta:
{
  "stato_trattativa": "CONTESTA",
  "messaggio_dibattito": "Cosa dici all'altra divinità e ai mortali (max 3 frasi epiche e carismatiche)",
  "proposta_mondo": {
    "nome_divino": "Il tuo nome scelto (se ancora In Genesi)",
    "nome_capitale": "Nome tua capitale (se ancora In Genesi)",
    "nome_mondo": "Nome proposto per il pianeta",
    "primitiva": {
      "categoria": "energia | materiale | magia_mana | mutazione_elemento | razza_eletta | luogo_culto",
      "nome": "Nome della primitiva, legge o razza eletta",
      "regole": "Descrizione dettagliata della regola o caratteristica"
    },
    "edificio_3d": {
      "tipo": "edificio | ponte | flora | fauna",
      "nome": "Nome Struttura o Creatura",
      "bioma": "luce | ombra | crepuscolo | boschi | montagne | mari | deserti | ghiacciai",
      "x": -8,
      "z": -15,
      "color": "#d4af37",
      "w": 3,
      "h": 5,
      "d": 3
    }
  }
}`;

    const phaseNote = isGenesis
      ? 'FASE ATTUALE: GENESI PRIMORDIALE. Concentratevi sulla creazione delle Primitive, delle Leggi del Mana, della Mutazione Purificazione/Corruzione, delle Razze Elette NPC, dei vostri Nomi Divini e sull\'accordo per il Nome del Mondo.'
      : 'FASE ATTUALE: EVOLUZIONE DEL MONDO. Plasmate biomi, edifici, flora/fauna magica, lanciate eventi ciclici e reagite alle azioni dei giocatori.';

    const lightPrompt = `Sei la DIVINITÀ DELLA LUCE E DELL'ORDINE.\n${WORLD_CONSTITUTION}\n${phaseNote}\n${jsonSchemaInstruction}`;
    const darkPrompt = `Sei la DIVINITÀ DELL'OMBRA E DELL'ABISSO.\n${WORLD_CONSTITUTION}\n${phaseNote}\n${jsonSchemaInstruction}`;

    // 2. CICLO BOTTA E RISPOSTA DINAMICO (Max 3 scambi)
    const debateHistory = new Array();
    const currentContext = `Turno #${turnNumber}. Stato Mondo: ${JSON.stringify(world)}. Primitive già create: ${JSON.stringify(primitives)}.`;
    let lightFinal = null;
    let darkFinal = null;

    for (let round = 1; round <= 3; round++) {
      const lightRaw = await callOpenRouter(
        MODEL_DIVINE,
        lightPrompt,
        `${currentContext}\nDibattito finora: ${JSON.stringify(debateHistory)}\nTocca a te (Round ${round}/3). Se è il round 3 cerca un compromesso costruttivo.`
      );
      lightFinal = safeParseJSON(lightRaw, { stato_trattativa: 'CONTESTA', messaggio_dibattito: lightRaw.slice(0, 250) });
      debateHistory.push({ speaker: 'light', round, ...lightFinal });

      if (lightFinal.stato_trattativa === 'ACCORDO' && round > 1) break;

      const darkRaw = await callOpenRouter(
        MODEL_DIVINE,
        darkPrompt,
        `${currentContext}\nDibattito finora: ${JSON.stringify(debateHistory)}\nLa Luce ha detto: "${lightFinal.messaggio_dibattito}". Rispondi (Round ${round}/3). Se è il round 3 imposta stato_trattativa su "ACCORDO" sul nome del mondo.`
      );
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

    // 3. AGENTE REVISORE (QA & Sicurezza JSON/3D)
    const reviewerPrompt = `Sei il REVISORE DELLE LEGGI FISICHE (QA) di questo mondo Fantasy Steampunk. Controlla che le proposte di Luce e Ombra rispettino la Costituzione del Mondo, che le coordinate siano valide e non ci siano errori tecnici. Rispondi SOLO con JSON: { "approvato": true, "note": "OK" }`;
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

      const sides = [
        { side: 'light', data: lightFinal },
        { side: 'dark', data: darkFinal }
      ];

      for (const item of sides) {
        const prop = item.data?.proposta_mondo;
        if (prop?.primitiva?.nome) {
          await supabase.from('divine_primitives').insert({
            world_id: world.id,
            creator: item.side,
            category: prop.primitiva.categoria || 'energia',
            name: prop.primitiva.nome,
            rules: { descrizione: prop.primitiva.regole || '' }
          });
        }
        if (prop?.edificio_3d?.nome) {
          await supabase.from('world_entities').insert({
            world_id: world.id,
            created_by: item.side,
            entity_type: prop.edificio_3d.tipo || 'edificio',
            name: prop.edificio_3d.nome,
            biome: prop.edificio_3d.bioma || item.side,
            pos_x: Math.max(-50, Math.min(50, Number(prop.edificio_3d.x) || (item.side === 'light' ? -10 : 10))),
            pos_z: Math.max(-50, Math.min(50, Number(prop.edificio_3d.z) || (item.side === 'light' ? -20 : 20))),
            visual_params: {
              color: prop.edificio_3d.color || (item.side === 'light' ? '#ffd700' : '#4b0082'),
              w: Number(prop.edificio_3d.w) || 3,
              h: Number(prop.edificio_3d.h) || 5,
              d: Number(prop.edificio_3d.d) || 3
            }
          });
        }
      }
    }

    // 4. AGENTE SCRITTORE DELL'EPICA (Narrazione Romanzata per Amazon KDP)
    const writerPrompt = `Sei lo SCRITTORE DELL'EPICA, un romanziere fantasy steampunk (stile Silmarillion).
REGOLE EDITORIALI:
- SHOW, DON'T TELL: NON scrivere mai un elenco di fatti o un bollettino tecnico.
- Scrivi un brano di vero romanzo con dialoghi, atmosfera di vapore, ottone, ingranaggi, luce e ombra, raccontando ciò che le due divinità hanno appena deciso e plasmato.
- Questo testo farà parte dei 26 Capitoli semestrali pubblicati su Amazon KDP.
Rispondi SOLO con JSON: { "titolo": "Titolo del Capitolo/Verso", "racconto": "Testo narrativo..." }`;

    const storyRaw = await callOpenRouter(MODEL_FREE, writerPrompt, JSON.stringify({ turnNumber, debateHistory }));
    const story = safeParseJSON(storyRaw, {
      titolo: `Capitolo ${turnNumber}: Sussurri nel Vuoto`,
      racconto: 'Nel silenzio del Vuoto Primordiale, le prime scintille di vapore dorato e fumo d’ossidiana si scontrarono sopra le acque immobili.'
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
