module.exports = {
  desc: 'forge_3d_model: {nome, categoria:"edificio|creatura|macchina|natura|artefatto", x, z, scala, parti:[{geo:"sfera|cilindro|cono|toro|cristallo|cubo|arco", px, py, pz, rx, ry, rz, sx, sy, sz, color, metallo:true, luce:false, ruotaY:0}]} — assembla da zero qualsiasi modello 3D composto da più parti geometriche',
  run: (ctx, p) => {
    const safeParts = (Array.isArray(p.parti) ? p.parti : []).slice(0, 14).map(pt => ({
      geo: pt.geo || 'cilindro',
      px: Number(pt.px) || 0, py: Math.max(0, Number(pt.py) || 1), pz: Number(pt.pz) || 0,
      rx: Number(pt.rx) || 0, ry: Number(pt.ry) || 0, rz: Number(pt.rz) || 0,
      sx: Math.max(0.1, Math.min(8, Number(pt.sx) || 1)),
      sy: Math.max(0.1, Math.min(12, Number(pt.sy) || 1)),
      sz: Math.max(0.1, Math.min(8, Number(pt.sz) || 1)),
      color: pt.color || (ctx.side === 'light' ? '#ffd700' : '#9b30ff'),
      metallo: Boolean(pt.metallo),
      luce: Boolean(pt.luce),
      ruotaY: Number(pt.ruotaY) || 0
    }));
    return ctx.sb('world_entities', 'POST', {
      world_id: ctx.wid, created_by: ctx.side, entity_type: p.categoria || 'artefatto',
      name: p.nome || 'Creazione Divina', biome: ctx.side,
      pos_x: Math.max(-50, Math.min(50, Number(p.x) || 0)),
      pos_z: Math.max(-50, Math.min(50, Number(p.z) || 0)),
      visual_params: { custom_blueprint: true, scala: Math.max(0.5, Math.min(2.5, Number(p.scala) || 1)), parti: safeParts }
    });
  }
};
