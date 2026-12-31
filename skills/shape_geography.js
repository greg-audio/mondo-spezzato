module.exports = {
  desc: 'shape_geography: {tipo:"montagna|lago|strada|ponte|foresta|cratere|mare|grotta|fiume", nome, x1, z1, x2, z2, raggio, altezza, profondita, color} — scolpisce la geografia del mondo (montagne, laghi, strade, ponti, foreste, mari, grotte percorribili e fiumi sinuosi) tra -9000 e +9000',
  run: (ctx, p) => {
    const tipo = p.tipo || 'montagna';
    const isCave = tipo === 'grotta';
    const isRiver = tipo === 'fiume';
    const x1 = Math.max(-9000, Math.min(9000, Number(p.x1 ?? p.x) || 0));
    const z1 = Math.max(-9000, Math.min(9000, Number(p.z1 ?? p.z) || 0));
    const x2 = Math.max(-9000, Math.min(9000, Number(p.x2) || x1));
    const z2 = Math.max(-9000, Math.min(9000, Number(p.z2) || z1));
    return ctx.sb('world_entities', 'POST', {
      world_id: ctx.wid,
      created_by: ctx.side,
      entity_type: 'geografia_' + tipo,
      name: p.nome || (isCave ? 'Grotta' : isRiver ? 'Fiume' : 'Formazione Naturale'),
      biome: ctx.side,
      pos_x: x1,
      pos_z: z1,
      visual_params: {
        is_geo: true,
        geo_type: tipo,
        x1,
        z1,
        x2,
        z2,
        raggio: isCave
          ? Math.max(5, Math.min(80, Number(p.raggio) || 12))
          : isRiver
            ? Math.max(24, Math.min(1200, Number(p.raggio) || 120))
            : Math.max(8, Math.min(400, Number(p.raggio) || 35)),
        altezza: isCave
          ? Math.max(10, Math.min(400, Number(p.profondita) || 26))
          : Math.max(4, Math.min(180, Number(p.altezza) || 45)),
        profondita: isCave ? Math.max(10, Math.min(800, Number(p.profondita) || 26)) : undefined,
        color: p.color || (ctx.side === 'light' ? '#5c7c66' : '#2d1b3d')
      }
    });
  }
};
