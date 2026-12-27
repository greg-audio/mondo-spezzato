module.exports = {
  desc: 'ecosystem: {tipo:"flora|fauna", nome, proprieta, x, z, color}',
  run: (ctx, p) => ctx.sb('world_entities', 'POST', { world_id: ctx.wid, created_by: ctx.side, entity_type: p.tipo||'flora', name: p.nome||'Specie', biome: ctx.side, pos_x: Math.max(-50,Math.min(50,Number(p.x)||5)), pos_z: Math.max(-50,Math.min(50,Number(p.z)||5)), visual_params: { color: p.color||'#2ecc71', w: 1, h: 1.5, d: 1 }, metadata: { proprieta: p.proprieta||'' } })
};
