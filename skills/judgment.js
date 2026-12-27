module.exports = {
  desc: 'judgment: {target_username, verdict:"benedizione|maledizione|esilio_traditore", reason}',
  run: (ctx, p) => ctx.sb('divine_logs', 'POST', { world_id: ctx.wid, turn_number: ctx.turn, speaker: ctx.side, message: `[GIUDIZIO su ${p.target_username||'un mortale'} — ${p.verdict||'segno'}]: ${p.reason||''}` })
};
