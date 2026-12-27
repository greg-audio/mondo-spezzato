module.exports = {
  desc: 'create_race_or_npc: {modalita:"razza_giocabile|npc_3d", nome, is_artefatto:false, descrizione, abilita_passiva, debolezza, bonus_hp:0, bonus_mana:0, altezza_scala:1.0, corporatura:1.0, tratti_nativi:"nessuno|corna|ali_meccaniche|nucleo_vapore", colore_pelle:"#dcb896", x, z, color} — crea una Razza giocabile completa con morfologia 3D e statistiche (che appare subito nel menu Avatar) oppure un NPC vivo',
  run: (ctx, p) => {
    const stats = {
      descrizione: p.descrizione || '',
      abilita_passiva: p.abilita_passiva || 'Adattamento Etereo',
      debolezza: p.debolezza || 'Nessuna',
      is_artefatto: Boolean(p.is_artefatto),
      bonus_hp: Math.max(-30, Math.min(80, Number(p.bonus_hp) || 0)),
      bonus_mana: Math.max(-30, Math.min(80, Number(p.bonus_mana) || 0)),
      altezza_scala: Math.max(0.72, Math.min(1.38, Number(p.altezza_scala) || 1.0)),
      corporatura: Math.max(0.8, Math.min(1.4, Number(p.corporatura) || 1.0)),
      tratti_nativi: p.tratti_nativi || 'nessuno',
      colore_pelle: p.colore_pelle || (p.is_artefatto ? '#c59b27' : '#dcb896')
    };

    if (p.modalita === 'razza_giocabile') {
      return ctx.sb('divine_primitives', 'POST', {
        world_id: ctx.wid, creator: ctx.side, category: 'razza_giocabile',
        name: p.nome || 'Stirpe del Vapore',
        rules: stats
      });
    }
    return ctx.sb('world_entities', 'POST', {
      world_id: ctx.wid, created_by: ctx.side, entity_type: 'npc_vivo',
      name: p.nome || 'Sentinella', biome: ctx.side,
      pos_x: Math.max(-8500, Math.min(8500, Number(p.x) || 0)),
      pos_z: Math.max(-8500, Math.min(8500, Number(p.z) || 0)),
      visual_params: { is_npc: true, color: p.color || (ctx.side === 'light' ? '#ffd700' : '#9b30ff'), ...stats },
      metadata: stats
    });
  }
};
