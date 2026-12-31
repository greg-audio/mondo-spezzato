module.exports = {
  desc: 'create_race_or_npc: {modalita:"razza_giocabile", nome, is_artefatto:false, silhouette:"umana|elfica|nanica|orchesca|demoniaca|automa|golem", descrizione, abilita_passiva, debolezza, bonus_hp:10, bonus_mana:10, altezza_min:0.9, altezza_max:1.15, variabili_razza:{...}, palette_pelle:[...], x, z} — crea una Razza giocabile completa e una comunità di 4-6 NPC in raggiera 12-35m',
  run: async (ctx, p) => {
    const raceName = p.nome || 'Aether-Eldar';
    const silhouette = p.silhouette || (p.is_artefatto ? 'automa' : 'elfica');
    const race = await ctx.sb('divine_primitives', 'POST', {
      world_id: ctx.wid, creator: ctx.side, category: 'razza_giocabile',
      name: raceName,
      rules: {
        descrizione: p.descrizione || '',
        abilita_passiva: p.abilita_passiva || 'Risonanza Eterea',
        debolezza: p.debolezza || 'Instabilità al Crepuscolo',
        is_artefatto: Boolean(p.is_artefatto),
        silhouette,
        bonus_hp: Math.max(-20, Math.min(80, Number(p.bonus_hp) || 10)),
        bonus_mana: Math.max(-20, Math.min(80, Number(p.bonus_mana) || 10)),
        altezza_min: Number(p.altezza_min) || 0.9,
        altezza_max: Number(p.altezza_max) || 1.15,
        variabili_razza: p.variabili_razza || {
          occhi: ['dorati', 'azzurri', 'violetti', 'smeraldo', 'meccanici'],
          naso: ['dritto', 'aquilino', 'affilato', 'piatto', 'ottone'],
          mento: ['scolpito', 'affilato', 'squadrato', 'zanne', 'runico'],
          capelli: ['chioma_fluente', 'treccia_norrena', 'cresta_vapore', 'bobine_rame', 'rasati'],
          tatuaggi: ['nessuno', 'rune_solari', 'circuiti_vapore', 'cicatrici_abisso', 'tribali_crepuscolo'],
          extra: ['nessuno', 'ali_meccaniche', 'corna_ricurve', 'coda_eterea', 'aureola_ingranaggi']
        },
        palette_pelle: Array.isArray(p.palette_pelle) ? p.palette_pelle : ['#dcb896', '#c68642', '#e5c488', '#5c5866', '#2d1b3d']
      }
    });

    const count = 4 + Math.floor(Math.random() * 3);
    const cx = Math.max(-8500, Math.min(8500, Number(p.x ?? 0) || 0));
    const cz = Math.max(-8500, Math.min(8500, Number(p.z ?? 260) || 0));
    const col = ctx.side === 'light' ? '#ffd700' : ctx.side === 'dark' ? '#9b30ff' : '#00e5ff';
    const roles = ['Guardia', 'Mercante', 'Esploratore', 'Sapiente', 'Artigiano', 'Cittadino'];
    const batch = [];

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + 0.7;
      const radius = 12 + ((i * 37) % 24);
      const role = roles[i % roles.length];
      batch.push({
        world_id: ctx.wid,
        created_by: ctx.side,
        entity_type: 'npc_vivo',
        name: `${role} ${raceName} ${i + 1}`,
        biome: ctx.side,
        pos_x: Math.round((cx + Math.cos(ang) * radius) * 100) / 100,
        pos_z: Math.round((cz + Math.sin(ang) * radius) * 100) / 100,
        visual_params: {
          is_npc: true,
          silhouette,
          isArtifact: Boolean(p.is_artefatto) || silhouette === 'automa',
          color: col,
          altezza: Number(p.altezza_min) || 0.9 + (i % 4) * 0.04,
          muscolosita: 1.0 + (i % 3) * 0.05
        },
        metadata: {
          razza: raceName,
          ruolo: role,
          routine: i % 3 === 0 ? 'pattuglia' : i % 3 === 1 ? 'mercato' : 'prega',
          dialogo: `Benvenuto, viandante. Siamo la comunità di ${raceName}.`
        }
      });
    }

    if (batch.length) await ctx.sb('world_entities', 'POST', batch);
    return race;
  }
};