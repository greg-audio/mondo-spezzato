async function sbFetch(url, key, endpoint, method = 'GET', body = null) {
  const res = await fetch(`${url}/rest/v1/${endpoint}`, {
    method,
    headers: { 'apikey': key, 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

module.exports = async (req, res) => {
  const sbUrl = "https://enjqvmvydhzyrjkxazfn.supabase.co";
  const sbKey = process.env.SUPABASE_SERVICE_KEY;
  if (!sbUrl || !sbKey) return res.status(500).json({ error: 'Env mancanti' });

  const worlds = await sbFetch(sbUrl, sbKey, 'worlds?slug=eq.steampunk-1&limit=1');
  const world = worlds?.[0];
  if (!world) return res.status(404).json({ error: 'Mondo non trovato' });

  const existingPrims = await sbFetch(sbUrl, sbKey, `divine_primitives?world_id=eq.${world.id}`) || [];
  const existingEnts = await sbFetch(sbUrl, sbKey, `world_entities?world_id=eq.${world.id}`) || [];
  const logs = await sbFetch(sbUrl, sbKey, `divine_logs?world_id=eq.${world.id}&order=created_at.asc&limit=150`) || [];

  const createdRaces = [];
  const createdPlaces = [];

  // 1. Catalogo completo delle Razze forgiate dalle IA nei turni 1..75 + eventuali altre trovate nei log
  const historicalRaces = [
    { name: 'Umani di Aether', creator: 'light', silhouette: 'umana', is_artefatto: false, bonus_hp: 10, bonus_mana: 5, desc: 'Esseri mortali adattabili connessi al vapore e all’ottone.' },
    { name: 'Guardiani del Vapore Puro', creator: 'light', silhouette: 'automa', is_artefatto: true, bonus_hp: 40, bonus_mana: 25, desc: 'Automoidi di ottone lucido con tute di vapore integrate e visiere di cristallo.' },
    { name: 'Serafini d’Ottone', creator: 'light', silhouette: 'umana', is_artefatto: true, bonus_hp: 25, bonus_mana: 35, desc: 'Automi umanoidi alati con nuclei solari pulsanti.' },
    { name: 'Forgiatori d’Ombra', creator: 'dark', silhouette: 'demoniaca', is_artefatto: false, bonus_hp: 30, bonus_mana: 25, desc: 'Guerrieri delle forge d’ossidiana dagli occhi incandescenti.' },
    { name: 'Jotunn della Cenere', creator: 'dark', silhouette: 'orchesca', is_artefatto: false, bonus_hp: 50, bonus_mana: 10, desc: 'Colossi delle fornaci d’ossidiana temprati nel fumo nero.' }
  ];

  // Estrae anche eventuali altre razze citate nei messaggi dei log
  const fullText = logs.map(l => l.message).join('\n');
  const extraMatches = fullText.match(/(?:razza|stirpe|popolo)\s+(?:dei|degli|delle|di)\s+([A-ZÀ-Ú][a-zà-ú]+(?:\s+(?:d’|del|dei|delle|di)?\s*[A-ZÀ-Ú][a-zà-ú]+){0,2})/g) || [];
  extraMatches.forEach(m => {
    const cleanName = m.replace(/^(?:razza|stirpe|popolo)\s+(?:dei|degli|delle|di)\s+/i, '').trim();
    if (cleanName.length > 4 && !historicalRaces.some(r => r.name.toLowerCase() === cleanName.toLowerCase())) {
      historicalRaces.push({ name: cleanName, creator: 'twilight', silhouette: 'elfica', is_artefatto: false, bonus_hp: 15, bonus_mana: 15, desc: 'Stirpe antica risvegliata dalle cronache di Eclisse di Ferro.' });
    }
  });

  for (const r of historicalRaces) {
    if (!existingPrims.some(p => p.name.toLowerCase() === r.name.toLowerCase() && p.category === 'razza_giocabile')) {
      await sbFetch(sbUrl, sbKey, 'divine_primitives', 'POST', {
        world_id: world.id, creator: r.creator, category: 'razza_giocabile', name: r.name,
        rules: {
          descrizione: r.desc, silhouette: r.silhouette, is_artefatto: r.is_artefatto,
          bonus_hp: r.bonus_hp, bonus_mana: r.bonus_mana,
          abilita_passiva: 'Risonanza Antica di Eclisse di Ferro',
          debolezza: 'Vulnerabilità alla fazione opposta',
          variabili_razza: {
            occhi: ['dorati', 'azzurri', 'violetti', 'smeraldo', 'meccanici'],
            naso: ['dritto', 'aquilino', 'affilato', 'piatto', 'ottone'],
            mento: ['scolpito', 'affilato', 'squadrato', 'zanne', 'runico'],
            capelli: ['chioma_fluente', 'treccia_norrena', 'cresta_vapore', 'bobine_rame', 'rasati'],
            tatuaggi: ['nessuno', 'rune_solari', 'circuiti_vapore', 'cicatrici_abisso', 'tribali_crepuscolo'],
            extra: ['nessuno', 'ali_meccaniche', 'corna_ricurve', 'coda_eterea', 'aureola_ingranaggi']
          }
        }
      });
      createdRaces.push(r.name);
    }
  }

  // 2. Materializza i Villaggi & Portali citati nei turni passati + Folle di NPC
  const historicalPlaces = [
    { name: 'Villaggio di Vapore Alto', side: 'light', x: -3200, z: -6200, tipo: 'citta_centro', stile: 'gotico_steampunk' },
    { name: 'Villaggio di Vapore Chiaro', side: 'light', x: 2800, z: -5200, tipo: 'citta_centro', stile: 'romano' },
    { name: 'Bastione dei Fulmini', side: 'dark', x: -2600, z: 5800, tipo: 'citta_centro', stile: 'gotico_steampunk' },
    { name: 'Fucina dell’Abisso', side: 'dark', x: 2600, z: 6200, tipo: 'citta_centro', stile: 'romano' },
    { name: 'Mercato della Soglia Spezzata', side: 'twilight', x: 0, z: 120, tipo: 'citta_centro', stile: 'romano' }
  ];

  for (const pl of historicalPlaces) {
    if (!existingEnts.some(e => e.name.toLowerCase() === pl.name.toLowerCase())) {
      const col = pl.side === 'light' ? '#ffd700' : pl.side === 'dark' ? '#9b30ff' : '#00e5ff';
      await sbFetch(sbUrl, sbKey, 'world_entities', 'POST', {
        world_id: world.id, created_by: pl.side, entity_type: pl.tipo, name: pl.name, biome: pl.side,
        pos_x: pl.x, pos_z: pl.z, visual_params: { is_city_hub: true, is_portal: true, has_interior: true, stile: pl.stile, color: col }
      });
      // Aggiunge anche 12 cittadini NPC attorno a ciascun luogo recuperato
      const npcBatch = [];
      for (let i = 0; i < 12; i++) {
        const ang = i * 2.4;
        npcBatch.push({
          world_id: world.id, created_by: pl.side, entity_type: 'npc_vivo',
          name: `Abitante di ${pl.name} #${i + 1}`, biome: pl.side,
          pos_x: Math.round(pl.x + Math.cos(ang) * (18 + i * 3)),
          pos_z: Math.round(pl.z + Math.sin(ang) * (18 + i * 3)),
          visual_params: { is_npc: true, silhouette: pl.side === 'light' ? 'automa' : pl.side === 'dark' ? 'demoniaca' : 'umana', color: col },
          metadata: { razza: pl.side === 'light' ? 'Umani di Aether' : 'Forgiatori d’Ombra', dialogo: `Benvenuto a ${pl.name}, viandante!` }
        });
      }
      await sbFetch(sbUrl, sbKey, 'world_entities', 'POST', npcBatch);
      createdPlaces.push(pl.name);
    }
  }

  return res.status(200).json({ success: true, recoveredRaces: createdRaces, recoveredPlaces: createdPlaces });
};
