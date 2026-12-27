module.exports = {
  desc: 'npc_events: {event_type:"quest|torneo|contest|npc_action", title, description, reward_gold}',
  run: (ctx, p) => ctx.sb('world_events', 'POST', { world_id: ctx.wid, created_by: ctx.side, event_type: p.event_type||'quest', title: p.title||'Chiamata Divina', description: p.description||'', reward_gold: Number(p.reward_gold)||5 })
};
