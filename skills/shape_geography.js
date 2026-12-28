module.exports = {
  desc: 'shape_geography: {tipo:"montagna|lago|strada|ponte|foresta|cratere|mare", nome, x1, z1, x2, z2, raggio, altezza, color} — scolpisce la geografia del mondo (montagne, laghi, strade tra due punti, ponti, foreste, mari) tra -9000 e +9000',
  run: (ctx, p) => ctx.sb('world_entities', 'POST', {
    world_id: ctx.wid,
    created_by: ctx.side,
    entity_type: 'geografia_' + (p.tipo || 'montagna'),
    name: p.nome || 'Formazione Naturale',
    biome: ctx.side,
    pos_x: Math.max(-9000, Math.min(9000, Number(p.x1 ?? p.x) || 0)),
    pos_z: Math.max(-9000, Math.min(9000, Number(p.z1 ?? p.z) || 0)),
    visual_params: {
      is_geo: true,
      geo_type: p.tipo || 'montagna',
      x2: Number(p.x2) || 0,
      z2: Number(p.z2) || 0,
      raggio: Math.max(8, Math.min(400, Number(p.raggio) || 35)),
      altezza: Math.max(4, Math.min(180, Number(p.altezza) || 45)),
      color: p.color || (ctx.side === 'light' ? '#5c7c66' : '#2d1b3d')
    }
  })
};
