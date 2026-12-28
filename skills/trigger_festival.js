const EVENTS = require('../events');
module.exports = {
  desc: 'trigger_festival: {event_id:"solstizio_aether|eclisse_abisso|fiera_crepuscolo|grande_torneo"} — attiva una festa o torneo mondiale con bonus per tutti i giocatori',
  run: async (ctx, p) => {
    const evKey = EVENTS[p.event_id] ? p.event_id : 'fiera_crepuscolo';
    const ev = EVENTS[evKey];
    await ctx.sb(`worlds?id=eq.${ctx.wid}`, 'PATCH', { active_event: evKey });
    return ctx.sb('world_events', 'POST', {
      world_id: ctx.wid, created_by: ctx.side, event_type: 'festa_mondiale',
      title: ev.nome, description: ev.desc, reward_gold: 10
    });
  }
};
