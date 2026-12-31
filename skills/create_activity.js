module.exports = {
  desc: 'create_activity: {tipo:"duello_arena|dadi_vapore|enigma_runico|forgia_alchemica|caccia_reliquia", nome, x, z, color, descrizione} — crea una struttura attivabile giocatore (arena, tavolo dei dadi, pilastro runico, forgia alchemica, zona di caccia) con modalità di interazione in 3D',
  run: async (ctx, p) => {
    const type = ['duello_arena', 'dadi_vapore', 'enigma_runico', 'forgia_alchemica', 'caccia_reliquia'].includes(p.tipo)
      ? p.tipo : 'duello_arena';
    const x = Math.max(-9000, Math.min(9000, Number(p.x ?? p.pos_x) || 0));
    const z = Math.max(-9000, Math.min(9000, Number(p.z ?? p.pos_z) || 0));
    return ctx.sb('world_entities', 'POST', {
      world_id: ctx.wid,
      created_by: ctx.side,
      entity_type: 'attività',
      name: p.nome || `Attività ${type}`,
      biome: ctx.side,
      pos_x: x,
      pos_z: z,
      visual_params: {
        is_activity: true,
        activity_type: type,
        color: p.color || (ctx.side === 'light' ? '#ffd700' : ctx.side === 'dark' ? '#9b30ff' : '#00e5ff'),
        description: p.descrizione || ''
      }
    });
  }
};