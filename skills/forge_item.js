module.exports = {
  desc: 'forge_item: {slot:"elmo|corazza|spallacci|guanti|schinieri|mantello|vestito", category:"armatura|vestito|reliquia", style:"romana|gotica|steampunk|arcana|abisso|toga|abito_gotico|gilet_ingegnere|tunica_bardo", material:"legno_cuoio|lamiera|ottone|marmo_acciaio|ossidiana|cristallo_crepuscolo", name, description, color, asimmetria:boolean, bonus_hp:15, bonus_mana:10, bonus_forza:3, price_copper:800} — forgia un singolo pezzo indipendente di armatura o vestito equipaggiabile in 3D',
  run: (ctx, p) => ctx.sb('world_items', 'POST', {
    world_id: ctx.wid,
    created_by: ctx.side,
    slot: ['elmo','corazza','spallacci','guanti','schinieri','mantello','vestito'].includes(p.slot) ? p.slot : 'corazza',
    category: p.category || 'armatura',
    style: p.style || 'gotica',
    material: p.material || (ctx.side === 'light' ? 'ottone' : 'ossidiana'),
    name: p.name || 'Egida di Vapore',
    description: p.description || 'Forgiata nelle fucine divine.',
    visual_params: {
      color: p.color || (ctx.side === 'light' ? '#ffd700' : '#9b30ff'),
      asimmetria: Boolean(p.asimmetria)
    },
    bonuses: { hp: Number(p.bonus_hp) || 15, mana: Number(p.bonus_mana) || 10, forza: Number(p.bonus_forza) || 3 },
    price_copper: Math.max(100, Number(p.price_copper) || 800)
  })
};
