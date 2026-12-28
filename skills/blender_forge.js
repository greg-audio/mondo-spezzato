module.exports = {
  desc: 'blender_forge: {name, category:"statua|edificio|creatura|razza", x, z, bpy_script} — scrive uno script Python per Blender (bpy) che scolpisce un modello 3D complesso ad alta definizione (con mesh, bevel, subdivision e materiali PBR) da esportare in .GLB',
  run: (ctx, p) => ctx.sb('blender_models', 'POST', {
    world_id: ctx.wid,
    created_by: ctx.side,
    name: p.name || 'Scultura d’Aether',
    category: p.category || 'statua',
    bpy_script: String(p.bpy_script || 'import bpy\nbpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=2)\n'),
    pos_x: Math.max(-8500, Math.min(8500, Number(p.x) || 0)),
    pos_z: Math.max(-8500, Math.min(8500, Number(p.z) || 0)),
    status: 'pending'
  })
};
