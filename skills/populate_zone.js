module.exports = {
  desc: 'populate_zone: {zona:"citta_luce|citta_ombra|crepuscolo|boschi|montagne|laghi", raggio:120, quantita:25, quote_razze:{"Umano":45,"Guardiani del Vapore Puro":25,"Elfo Silvano":15,"Nano Ingegnere":15}, ruolo:"cittadino|guardia|artigiano|mercante|predone", x, z, is_campione:false, routine:"pattuglia|mercato|prega|caccia", dialogo} — popola in un solo colpo una città o regione con grandi folle di NPC (fino a 50) distribuiti per percentuale di razza, oppure crea un NPC Campione leggendario',
  run: async (ctx, p) => {
    const cx = Math.max(-8500, Math.min(8500, Number(p.x) || 0));
    const cz = Math.max(-8500, Math.min(8500, Number(p.z) || 0));
    const spread = Math.max(25, Math.min(350, Number(p.raggio) || 95));
    const count = p.is_campione ? 1 : Math.max(5, Math.min(50, Number(p.quantita) || 25));
    const col = ctx.side === 'light' ? '#ffd700' : ctx.side === 'dark' ? '#9b30ff' : '#00ffff';

    // Costruisce pool pesato dalle percentuali di razza richieste dall'IA
    const quotas = p.quote_razze && typeof p.quote_razze === 'object'
      ? Object.entries(p.quote_razze)
      : (ctx.side === 'light'
          ? [['Umani di Aether', 45], ['Guardiani del Vapore Puro', 25], ['Elfo Silvano', 15], ['Nano Ingegnere', 15]]
          : ctx.side === 'dark'
          ? [['Stirpe dell’Abisso', 45], ['Jotunn della Cenere', 25], ['Orco delle Forge', 20], ['Automa d’Ottone', 10]]
          : [['Umano', 40], ['Automa d’Ottone', 30], ['Elfo Silvano', 15], ['Nano Ingegnere', 15]]);

    const weightedPool = [];
    quotas.forEach(([rName, pct]) => {
      const slots = Math.max(1, Math.round((Number(pct) || 10) / 5));
      for (let s = 0; s < slots; s++) weightedPool.push(rName);
    });

    const rolesList = ['Cittadino', 'Guardia', 'Artigiano', 'Mercante', 'Viandante', 'Sentinella'];
    const batch = [];

    for (let i = 0; i < count; i++) {
      const ang = (i * 2.39996); // Distribuzione a spirale aurea naturale (nessuna fila rigida!)
      const dist = p.is_campione ? 0 : Math.sqrt((i + 1) / count) * spread;
      const chosenRace = weightedPool[i % weightedPool.length];
      const sil = chosenRace.toLowerCase().includes('elf') ? 'elfica'
        : chosenRace.toLowerCase().includes('nan') ? 'nanica'
        : chosenRace.toLowerCase().includes('orc') || chosenRace.toLowerCase().includes('jotunn') ? 'orchesca'
        : chosenRace.toLowerCase().includes('abiss') || chosenRace.toLowerCase().includes('demon') ? 'demoniaca'
        : chosenRace.toLowerCase().includes('autom') || chosenRace.toLowerCase().includes('guardiani') ? 'automa'
        : 'umana';

      batch.push({
        world_id: ctx.wid,
        created_by: ctx.side,
        entity_type: p.is_campione ? 'npc_campione' : 'npc_vivo',
        name: p.is_campione ? (p.ruolo || 'Campione dell’Eclisse') : `${p.ruolo || rolesList[i % rolesList.length]} • ${chosenRace}`,
        biome: p.zona || ctx.side,
        pos_x: Math.round(cx + Math.cos(ang) * dist),
        pos_z: Math.round(cz + Math.sin(ang) * dist),
        visual_params: {
          is_npc: true,
          is_champion: Boolean(p.is_campione),
          silhouette: sil,
          isArtifact: sil === 'automa',
          color: col,
          altezza: p.is_campione ? 1.28 : (0.94 + (i % 5) * 0.03),
          muscolosita: p.is_campione ? 1.24 : (0.95 + (i % 4) * 0.04)
        },
        metadata: {
          razza: chosenRace,
          routine: p.routine || 'pattuglia',
          dialogo: p.dialogo || `Che ${ctx.side === 'light' ? 'la Luce d’Aether' : ctx.side === 'dark' ? 'le Fornaci di Noxum' : 'la Soglia del Crepuscolo'} guidino i tuoi passi.`
        }
      });
    }

    // Inserimento batch unico su Supabase (istantaneo anche per 50 NPC!)
    return ctx.sb('world_entities', 'POST', batch);
  }
};
