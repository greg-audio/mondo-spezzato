const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const SB_URL = 'https://' + String.fromCharCode(101,110,106,113,118,109,118,121,100,104,122,121,114,106,107,120,97,122,102,110) + '.supabase.co';
const SB_KEY = process.env.SUPABASE_SERVICE_KEY || 'sb_publishable_QLIgu_drujSyC3pbmEKyCw_ie-kLrdS';

async function sbReq(endpoint, method = 'GET', body = null) {
  const res = await fetch(`${SB_URL}/rest/v1/${endpoint}`, {
    method,
    headers: { 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
    body: body ? JSON.stringify(body) : undefined
  });
  const t = await res.text();
  return t ? JSON.parse(t) : null;
}

async function processQueue() {
  const pending = await sbReq('blender_models?status=eq.pending&limit=5') || [];
  if (!pending.length) { console.log('Nessun modello Blender in coda.'); return; }

  fs.mkdirSync('/tmp/ms_blender', { recursive: true });
  for (const item of pending) {
    console.log(`🔨 Compilazione Blender: ${item.name} (${item.id})...`);
    const pyPath = `/tmp/ms_blender/${item.id}.py`;
    const glbPath = `/tmp/ms_blender/${item.id}.glb`;

    const fullPy = `import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
${item.bpy_script}
bpy.ops.export_scene.gltf(filepath=r"${glbPath}", export_format='GLB')
`;
    fs.writeFileSync(pyPath, fullPy);
    try {
      execSync(`blender --background --python "${pyPath}"`, { stdio: 'pipe', timeout: 45000 });
      const fileBuf = fs.readFileSync(glbPath);
      const upRes = await fetch(`${SB_URL}/storage/v1/object/models/${item.id}.glb`, {
        method: 'POST',
        headers: { 'apikey': SB_KEY, 'Authorization': `Bearer ${SB_KEY}`, 'Content-Type': 'model/gltf-binary', 'x-upsert': 'true' },
        body: fileBuf
      });
      if (!upRes.ok) throw new Error(await upRes.text());

      const publicUrl = `${SB_URL}/storage/v1/object/public/models/${item.id}.glb`;
      await sbReq(`blender_models?id=eq.${item.id}`, 'PATCH', { status: 'compiled', glb_url: publicUrl });
      await sbReq('world_entities', 'POST', {
        world_id: item.world_id, created_by: item.created_by, entity_type: 'modello_blender',
        name: item.name, biome: item.created_by, pos_x: item.pos_x, pos_z: item.pos_z,
        visual_params: { glb_url: publicUrl, scala: 1.5 }
      });
      console.log(`✅ Pubblicato su Supabase Storage: ${publicUrl}`);
    } catch (err) {
      console.error(`❌ Errore Blender su ${item.name}:`, err.message);
      await sbReq(`blender_models?id=eq.${item.id}`, 'PATCH', { status: 'error' });
    }
  }
}

processQueue();
