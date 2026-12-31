const sbUrl = 'https://' + String.fromCharCode(101,110,106,113,118,121,100,104,122,121,114,106,107,120,97,122,102,110) + '.supabase.co';

async function sbFetch(url, key, endpoint, method = 'GET', body = null) {
  const res = await fetch(`${url}/rest/v1/${endpoint}`, {
    method,
    headers: { 'apikey': key, 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Supabase ${method} ${endpoint} failed: ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

module.exports = async (req, res) => {
  const sbKey = process.env.SUPABASE_SERVICE_KEY;
  if (!sbKey) return res.status(500).json({ error: 'SUPABASE_SERVICE_KEY mancante' });

  try {
    const body = req.body || {};
    const slot = ['elmo', 'corazza', 'spallacci', 'guanti', 'schinieri', 'mantello', 'vestito'].includes(body.slot)
      ? body.slot : 'corazza';
    const category = ['armatura', 'vestito', 'reliquia'].includes(body.category) ? body.category : 'armatura';
    const item = {
      world_id: body.world_id,
      created_by: 'player',
      slot,
      category,
      style: body.style || 'gotica',
      material: body.material || 'marmo_acciaio',
      name: (body.name || 'Forgiato del Viandante').slice(0, 120),
      description: (body.description || 'Forgiato con mani e materia prima.').slice(0, 500),
      visual_params: { color: body.color || '#ffd700', asimmetria: Boolean(body.asimmetria) },
      bonuses: {
        hp: Math.max(-50, Math.min(200, Number(body.bonus_hp) || 0)),
        mana: Math.max(-50, Math.min(200, Number(body.bonus_mana) || 0)),
        forza: Math.max(-20, Math.min(80, Number(body.bonus_forza) || 0))
      },
      price_copper: Math.max(100, Number(body.price_copper) || 800)
    };

    const inserted = await sbFetch(sbUrl, sbKey, 'world_items', 'POST', item);
    if (!inserted || !inserted[0]) return res.status(500).json({ error: 'Insert non riuscito' });
    return res.status(200).json(inserted[0]);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};