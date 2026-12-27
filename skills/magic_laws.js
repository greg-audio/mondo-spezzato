module.exports = {
  desc: 'magic_laws: {categoria:"energia|materiali|magia_mana|mutazione_elemento|razza_eletta", nome, regole}',
  run: (ctx, p) => ctx.sb('divine_primitives', 'POST', { world_id: ctx.wid, creator: ctx.side, category: p.categoria||'magia_mana', name: p.nome||'Legge Arcana', rules: { descrizione: p.regole||'' } })
};
