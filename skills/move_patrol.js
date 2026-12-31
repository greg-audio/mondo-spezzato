module.exports = {
  desc: 'move_patrol: {entity_id, radius, speed, phase} — sposta un NPC su una pattuglia circolare e aggiorna pos_x/pos_z su Supabase; il client applica la nuova posizione via polling/realtime',
  run: async (ctx, p) => {
    const id = p.entity_id || p.id;
    if (!id) throw new Error('move_patrol richiede entity_id');
    const rows = await ctx.sb(`world_entities?id=eq.${encodeURIComponent(id)}&select=*`, 'GET');
    const ent = rows && rows[0];
    if (!ent) throw new Error('NPC non trovato: ' + id);
    const radius = Math.max(4, Math.min(300, Number(p.radius) || 20));
    const speed = Math.max(0.2, Math.min(20, Number(p.speed) || 2));
    const phase = Number(p.phase) || 0;
    const t = (Number(ctx.turn) || 0) * 0.65 + phase;
    const originX = Number(ent.patrol_origin_x ?? ent.pos_x) || 0;
    const originZ = Number(ent.patrol_origin_z ?? ent.pos_z) || 0;
    const nx = originX + Math.cos(t) * radius;
    const nz = originZ + Math.sin(t) * radius;
    const rx = Math.round(nx * 100) / 100;
    const rz = Math.round(nz * 100) / 100;
    await ctx.sb(`world_entities?id=eq.${encodeURIComponent(ent.id)}`, 'PATCH', {
      pos_x: rx,
      pos_z: rz,
      patrol_origin_x: originX,
      patrol_origin_z: originZ,
      patrol_radius: radius,
      patrol_speed: speed,
      patrol_phase: phase,
      metadata: ent.metadata ? { ...ent.metadata, routine: 'pattuglia' } : { routine: 'pattuglia' },
      updated_at: new Date().toISOString()
    });
    return { id: ent.id, pos_x: rx, pos_z: rz };
  }
};