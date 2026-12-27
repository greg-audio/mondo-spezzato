module.exports = {
  desc: 'terraforming: {tipo:"edificio|ponte|montagna", nome, x, z, color, w, h, d}',
  run: (ctx, p) => ctx.sb('world_entities', 'POST', { world_id: ctx.wid, created_by: ctx.side, entity_type: p.tipo||'edificio', name: p.nome||'Struttura', biome: ctx.side, pos_x: Math.max(-50,Math.min(50,Number(p.x)||0)), pos_z: Math.max(-50,Math.min(50,Number(p.z)||0)), visual_params: { color: p.color||'#d4af37', w: Number(p.w)||3, h: Number(p.h)||4, d: Number(p.d)||3 } })
};
