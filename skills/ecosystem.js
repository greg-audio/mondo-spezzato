module.exports = {
  desc: 'ecosystem: {tipo:"fauna|flora", nome, ambiente:"boschi|montagne|laghi|pianura", cacciabile:true, addomesticabile:true, risorsa_drop, x, z, color} — popola gli ambienti attorno alle città con flora e fauna fantastica o reale cacciabile e addomesticabile come Pet',
  run: async (ctx, p) => {
    const cx = Math.max(-8500, Math.min(8500, Number(p.x) || 200));
    const cz = Math.max(-8500, Math.min(8500, Number(p.z) || 200));
    const count = p.tipo === 'flora' ? 5 : 3;
    for (let i = 0; i < count; i++) {
      await ctx.sb('world_entities', 'POST', {
        world_id: ctx.wid, created_by: ctx.side, entity_type: p.tipo || 'fauna',
        name: p.nome || (p.tipo === 'flora' ? 'Cristallo-Felce' : 'Cervo d’Ottone'),
        biome: p.ambiente || 'boschi',
        pos_x: Math.round(cx + Math.cos(i * 2.1) * (18 + i * 12)),
        pos_z: Math.round(cz + Math.sin(i * 2.1) * (18 + i * 12)),
        visual_params: { forma: p.tipo === 'flora' ? 'cristallo' : 'creatura_meccanica', color: p.color || '#2ecc71', scala: p.tipo === 'fauna' ? 1.15 : 1.0 },
        metadata: { cacciabile: p.cacciabile !== false, addomesticabile: p.addomesticabile !== false, risorsa_drop: p.risorsa_drop || 'Pelle & Ingranaggi Eterei' }
      });
    }
    return true;
  }
};
