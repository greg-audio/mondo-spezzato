module.exports = {
  desc: 'ecosystem: {tipo:"flora|fauna", forma:"cristallo|albero_vapore|creatura_meccanica", nome, proprieta, x, z, color}',
  run: (ctx, p) => ctx.sb('world_entities', 'POST', {
    world_id: ctx.wid, created_by: ctx.side, entity_type: p.tipo || 'flora', name: p.nome || 'Specie', biome: ctx.side,
    pos_x: Math.max(-50, Math.min(50, Number(p.x) || 5)), pos_z: Math.max(-50, Math.min(50, Number(p.z) || 5)),
    visual_params: { forma: p.forma || (p.tipo === 'fauna' ? 'creatura_meccanica' : 'cristallo'), color: p.color || '#2ecc71', scala: 1 },
    metadata: { proprieta: p.proprieta || '' }
  })
};
