module.exports = {
  desc: 'create_race_or_npc: {modalita:"razza_giocabile|npc_3d", nome, is_artefatto:false, descrizione, x, z, color} — aggiunge una nuova Razza giocabile al menu Avatar dei giocatori oppure fa apparire un NPC fisico nel mondo 3D',
  run: (ctx, p) => {
    if (p.modalita === 'razza_giocabile') {
      return ctx.sb('divine_primitives', 'POST', {
        world_id: ctx.wid, creator: ctx.side, category: 'razza_giocabile',
        name: p.nome || 'Stirpe del Vapore',
        rules: { descrizione: p.descrizione || '', is_artefatto: Boolean(p.is_artefatto) }
      });
    }
    return ctx.sb('world_entities', 'POST', {
      world_id: ctx.wid, created_by: ctx.side, entity_type: 'npc_vivo',
      name: p.nome || 'Sentinella', biome: ctx.side,
      pos_x: Math.max(-8500, Math.min(8500, Number(p.x) || 0)),
      pos_z: Math.max(-8500, Math.min(8500, Number(p.z) || 0)),
      visual_params: { is_npc: true, color: p.color || (ctx.side === 'light' ? '#ffd700' : '#9b30ff'), isArtifact: Boolean(p.is_artefatto) },
      metadata: { descrizione: p.descrizione || '' }
    });
  }
};
