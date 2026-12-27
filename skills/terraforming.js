module.exports = {
  desc: 'terraforming: {tipo:"edificio|ponte|montagna", forma:"torre_ingranaggi|cupola_aether|obelisco_runico|arco_ponte|picco_roccioso", nome, x, z, color, scala}',
  run: (ctx, p) => ctx.sb('world_entities', 'POST', {
    world_id: ctx.wid, created_by: ctx.side, entity_type: p.tipo || 'edificio', name: p.nome || 'Struttura', biome: ctx.side,
    pos_x: Math.max(-50, Math.min(50, Number(p.x) || 0)), pos_z: Math.max(-50, Math.min(50, Number(p.z) || 0)),
    visual_params: { forma: p.forma || (ctx.side === 'light' ? 'cupola_aether' : 'obelisco_runico'), color: p.color || (ctx.side === 'light' ? '#ffd700' : '#9b30ff'), scala: Math.max(0.6, Math.min(2.5, Number(p.scala) || 1)) }
  })
};
