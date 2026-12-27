module.exports = {
  desc: 'build_settlement: {tipo:"citta|villaggio|avamposto|miniera|santuario", nome, x, z, raggio, numero_edifici} — fonda un intero insediamento composto da più edifici, torri e strutture su scala territoriale (-8500..+8500)',
  run: async (ctx, p) => {
    const cx = Math.max(-8500, Math.min(8500, Number(p.x) || 0));
    const cz = Math.max(-8500, Math.min(8500, Number(p.z) || 0));
    const count = Math.max(3, Math.min(8, Number(p.numero_edifici) || 5));
    const rad = Math.max(20, Math.min(90, Number(p.raggio) || 40));
    const col = ctx.side === 'light' ? '#ffd700' : '#9b30ff';
    const formaMain = ctx.side === 'light' ? 'cupola_aether' : 'obelisco_runico';

    await ctx.sb('world_entities', 'POST', {
      world_id: ctx.wid, created_by: ctx.side, entity_type: 'insediamento',
      name: `${p.nome || 'Insediamento'} (Centro)`, biome: ctx.side,
      pos_x: cx, pos_z: cz,
      visual_params: { forma: formaMain, color: col, scala: 2.2, is_portal: true }
    });

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const bx = Math.round(cx + Math.cos(ang) * rad);
      const bz = Math.round(cz + Math.sin(ang) * rad);
      await ctx.sb('world_entities', 'POST', {
        world_id: ctx.wid, created_by: ctx.side, entity_type: 'edificio',
        name: `${p.nome || 'Borgo'} - Torre ${i + 1}`, biome: ctx.side,
        pos_x: bx, pos_z: bz,
        visual_params: { forma: i % 2 === 0 ? 'torre_ingranaggi' : formaMain, color: col, scala: 1.3 }
      });
    }
    return true;
  }
};
