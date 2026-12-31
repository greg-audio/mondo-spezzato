const turnHandler = require('./turn');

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

function todayRome() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });
}

module.exports = async (req, res) => {
  const sbUrl = 'https://enjqvmvydhzyrjkxazfn.supabase.co';
  const sbKey = process.env.SUPABASE_SERVICE_KEY;
  if (!sbKey) return res.status(500).json({ error: 'SUPABASE_SERVICE_KEY mancante' });
  const force = req.query?.force === 'true';
  try {
    const worlds = await sbFetch(sbUrl, sbKey, 'worlds?slug=eq.steampunk-1&limit=1');
    const world = worlds?.[0];
    if (!world) return res.status(404).json({ error: 'Mondo non trovato' });

    const today = todayRome();
    if (!force && world.last_battle_date === today) {
      return res.status(200).json({ skipped: true, reason: 'battaglia gia eseguita oggi', battleDate: today });
    }

    const lastAttacker = world.last_attacker;
    const att = (!lastAttacker || lastAttacker === 'dark') ? 'light' : 'dark';
    const def = att === 'light' ? 'dark' : 'light';

    // invoke turn handler internally
    let turnResult = null;
    const fakeReq = { ...req, query: { ...(req.query || {}), force_battle: 'true', force_attacker: att } };
    const fakeRes = {
      status: (c) => ({ json: (d) => { turnResult = { status: c, data: d }; } })
    };
    await turnHandler(fakeReq, fakeRes);
    if (!turnResult || turnResult.status !== 200) {
      return res.status(500).json({ error: 'turn failed', detail: turnResult });
    }
    const data = turnResult.data;
    const executed = data.executedSkills || [];
    const count = (s) => executed.filter(e => e.side === s && !e.error).length;
    const aScore = count(att) + Math.random();
    const dScore = count(def) + Math.random() + ((world.territory_balance?.[def] || 33) / 100);
    const tScore = count('twilight') + Math.random();
    let winner = att;
    if (tScore > aScore && tScore > dScore) winner = 'twilight';
    else if (dScore > aScore) winner = def;

    const bal = world.territory_balance || { light: 34, dark: 33, twilight: 33 };
    const shift = 4;
    if (winner === 'twilight') {
      // twilight takes from both
      bal.light = Math.max(10, bal.light - 2);
      bal.dark = Math.max(10, bal.dark - 2);
      bal.twilight = Math.min(80, bal.twilight + 4);
    } else {
      const loser = winner === att ? def : att;
      bal[winner] = Math.min(80, (bal[winner] || 33) + shift);
      bal[loser] = Math.max(10, (bal[loser] || 33) - shift);
    }
    // normalize-ish
    const total = bal.light + bal.dark + bal.twilight;
    if (total !== 100) {
      // adjust twilight
      bal.twilight = Math.max(10, Math.min(80, bal.twilight + (100 - total)));
    }

    await sbFetch(sbUrl, sbKey, `worlds?id=eq.${world.id}`, 'PATCH', {
      territory_balance: bal,
      last_battle_date: today,
      last_attacker: att
    });

    await sbFetch(sbUrl, sbKey, 'world_events', 'POST', {
      world_id: world.id,
      created_by: att,
      event_type: 'battaglia',
      title: `Battaglia di ${today}`,
      description: `Attaccante ${att} vs difensore ${def}. Vincitore: ${winner}. Shift: ${shift}%.`,
      reward_gold: 0
    });

    try {
      await sbFetch(sbUrl, sbKey, 'world_battles', 'POST', {
        world_id: world.id,
        battle_date: today,
        attacker: att,
        defender: def,
        winner,
        territory_shift_pct: shift,
        executed_skills: executed
      });
    } catch (e) {}

    return res.status(200).json({
      battleDate: today,
      attacker: att,
      defender: def,
      winner,
      territoryShift: shift,
      territory_balance: bal,
      executedSkills: executed,
      turnDialogue: data.turnDialogue
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};