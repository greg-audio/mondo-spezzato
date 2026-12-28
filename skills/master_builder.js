module.exports = {
  desc: 'master_builder: {tipo:"citta|villaggio|fortezza|santuario", nome, stile:"gotico_steampunk|romano|crepuscolo", x, z, raggio:60} — Capomastro Urbanista che costruisce un intero centro abitato ordinato con piazza centrale, Portale di Teletrasporto cittadino, strade a croce, edifici monumentali con interni esplorabili e case popolari (in legno per Luce, in lamiera per Ombra)',
  run: async (ctx, p) => {
    const cx = Math.max(-8500, Math.min(8500, Number(p.x) || 0));
    const cz = Math.max(-8500, Math.min(8500, Number(p.z) || 0));
    const rad = Math.max(40, Math.min(120, Number(p.raggio) || 60));
    const col = ctx.side === 'light' ? '#ffd700' : ctx.side === 'dark' ? '#9b30ff' : '#00e5ff';
    const stile = p.stile || (ctx.side === 'light' ? 'gotico_steampunk' : 'romano');

    // 1. Piazza Centrale + Portale di Teletrasporto + Monumento Esplorabile
    await ctx.sb('world_entities', 'POST', {
      world_id: ctx.wid, created_by: ctx.side, entity_type: 'citta_centro',
      name: p.nome || 'Val-Aethel', biome: ctx.side, pos_x: cx, pos_z: cz,
      visual_params: { is_city_hub: true, is_portal: true, has_interior: true, stile, radius: rad, color: col, scala: 1.5 }
    });

    // 2. Edificio Monumentale Esplorabile (Tempio/Taverna/Bottega) a Nord della piazza
    await ctx.sb('world_entities', 'POST', {
      world_id: ctx.wid, created_by: ctx.side, entity_type: 'edificio_esplorabile',
      name: `Santuario & Gilda di ${p.nome || 'Val-Aethel'}`, biome: ctx.side, pos_x: cx, pos_z: cz - Math.round(rad * 0.55),
      visual_params: { forma: stile === 'romano' ? 'tempio_romano' : 'cattedrale_gotica', has_interior: true, color: col, scala: 1.4 }
    });

    // 3. Quartiere Popolare: 4 Case Umili ordinate lungo le strade (legno per Luce, lamiera per Ombra)
    const houseType = ctx.side === 'light' ? 'casa_legno' : ctx.side === 'dark' ? 'casa_lamiera' : 'casa_pietra';
    const offsets = [[-0.5, 0.45], [0.5, 0.45], [-0.55, -0.15], [0.55, -0.15]];
    for (let i = 0; i < offsets.length; i++) {
      await ctx.sb('world_entities', 'POST', {
        world_id: ctx.wid, created_by: ctx.side, entity_type: 'casa_popolare',
        name: `Dimora ${i + 1} di ${p.nome || 'Val-Aethel'}`, biome: ctx.side,
        pos_x: Math.round(cx + offsets[i][0] * rad), pos_z: Math.round(cz + offsets[i][1] * rad),
        visual_params: { forma: houseType, has_interior: true, color: ctx.side === 'light' ? '#8b5a2b' : '#4a5568', scala: 1.0 }
      });
    }
    return true;
  }
};
