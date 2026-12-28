module.exports = {
  desc: 'populate_zone: {zona:"citta_luce|citta_ombra|crepuscolo|boschi|montagne|laghi", razza, ruolo:"cittadino|guardia|artigiano|mercante|campione|predone", quantita:6, x, z, is_campione:false, routine:"pattuglia|mercato|prega|caccia", dialogo} — popola un ambiente con gruppi di NPC o crea un NPC Campione leggendario con routine e dialogo',
  run: async (ctx, p) => {
    const cx = Math.max(-8500, Math.min(8500, Number(p.x) || 0));
    const cz = Math.max(-8500, Math.min(8500, Number(p.z) || 0));
    const count = p.is_campione ? 1 : Math.max(2, Math.min(10, Number(p.quantita) || 5));
    const col = ctx.side === 'light' ? '#ffd700' : ctx.side === 'dark' ? '#9b30ff' : '#00ffff';

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const dist = p.is_campione ? 0 : 12 + (i % 4) * 14;
      await ctx.sb('world_entities', 'POST', {
        world_id: ctx.wid, created_by: ctx.side,
        entity_type: p.is_campione ? 'npc_campione' : 'npc_vivo',
        name: p.is_campione ? (p.ruolo || 'Campione dell’Eclisse') : `${p.ruolo || 'Abitante'} (${p.razza || 'Popolo'}) #${i + 1}`,
        biome: p.zona || ctx.side,
        pos_x: Math.round(cx + Math.cos(ang) * dist),
        pos_z: Math.round(cz + Math.sin(ang) * dist),
        visual_params: {
          is_npc: true, is_champion: Boolean(p.is_campione), color: col,
          altezza_scala: p.is_campione ? 1.28 : 1.0,
          corporatura: p.is_campione ? 1.22 : 1.0,
          tratti_nativi: ctx.side === 'light' ? 'ali_meccaniche' : ctx.side === 'dark' ? 'corna' : 'nessuno'
        },
        metadata: {
          razza: p.razza || 'Umani di Aether',
          routine: p.routine || 'pattuglia',
          dialogo: p.dialogo || 'Che gli ingranaggi del destino proteggano il tuo cammino, viandante.'
        }
      });
    }
    return true;
  }
};
