module.exports = {
  desc: 'create_anything: {nome, categoria:"architettura|natura|creatura|fenomeno|macchina|artefatto", x, z, codice_threejs} — scrive codice JavaScript Three.js libero per generare QUALSIASI forma, effetto particellare, luce, meccanismo o creatura 3D. Nel codice hai a disposizione: THREE, group (THREE.Group dove aggiungere mesh/luci), e puoi restituire una funzione (t) => { ... } per animarlo ad ogni frame.',
  run: (ctx, p) => {
    const code = String(p.codice_threejs || '').slice(0, 3500);
    const forbidden = /(window|document|fetch|eval|Function|localStorage|sessionStorage|cookie|XMLHttpRequest|import)/;
    if (!code || forbidden.test(code)) return false;

    return ctx.sb('world_entities', 'POST', {
      world_id: ctx.wid,
      created_by: ctx.side,
      entity_type: p.categoria || 'creazione_libera',
      name: p.nome || 'Meraviglia Divina',
      biome: ctx.side,
      pos_x: Math.max(-55, Math.min(55, Number(p.x) || 0)),
      pos_z: Math.max(-55, Math.min(55, Number(p.z) || 0)),
      visual_params: { procedural_script: code }
    });
  }
};
