module.exports = {
  desc: 'divine_identity: {nome_divino, tratti_somatici, razza_eletta_npc:{nome, aspetto, abilita, ruolo}} — definisce l aspetto fisico/somatico della divinità e crea la sua Razza Eletta NPC non giocabile',
  run: async (ctx, p) => {
    const upd = {};
    if (ctx.side === 'light') {
      if (p.nome_divino) upd.deity_light_name = p.nome_divino;
      if (p.tratti_somatici) upd.deity_light_appearance = p.tratti_somatici;
      if (p.razza_eletta_npc) upd.light_chosen_race = p.razza_eletta_npc;
    } else {
      if (p.nome_divino) upd.deity_dark_name = p.nome_divino;
      if (p.tratti_somatici) upd.deity_dark_appearance = p.tratti_somatici;
      if (p.razza_eletta_npc) upd.dark_chosen_race = p.razza_eletta_npc;
    }
    if (Object.keys(upd).length > 0) {
      await ctx.sb(`worlds?id=eq.${ctx.wid}`, 'PATCH', upd);
    }
    if (p.razza_eletta_npc?.nome) {
      await ctx.sb('divine_primitives', 'POST', {
        world_id: ctx.wid,
        creator: ctx.side,
        category: 'razza_eletta',
        name: p.razza_eletta_npc.nome,
        rules: { descrizione: `${p.razza_eletta_npc.aspetto || ''} — ${p.razza_eletta_npc.abilita || ''}` }
      });
    }
    return true;
  }
};
