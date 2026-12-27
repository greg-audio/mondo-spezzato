module.exports = {
  desc: 'create_portal: {nome, x, z} — apre un nuovo Portale di Teletrasporto Etereo nella rete di viaggio rapido dei giocatori (-8500..+8500)',
  run: (ctx, p) => ctx.sb('world_entities', 'POST', {
    world_id: ctx.wid, created_by: ctx.side, entity_type: 'portale',
    name: p.nome || 'Portale Etereo', biome: ctx.side,
    pos_x: Math.max(-8500, Math.min(8500, Number(p.x) || 0)),
    pos_z: Math.max(-8500, Math.min(8500, Number(p.z) || 0)),
    visual_params: { forma: 'obelisco_runico', color: ctx.side === 'light' ? '#00ffff' : '#ff00ff', scala: 1.6, is_portal: true }
  })
};
