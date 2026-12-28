module.exports = {
  desc: 'create_race_or_npc: {modalita:"razza_giocabile", nome, is_artefatto:false, silhouette:"umana|elfica|nanica|orchesca|demoniaca|automa|golem", descrizione, abilita_passiva, debolezza, bonus_hp:10, bonus_mana:10, altezza_min:0.9, altezza_max:1.15, variabili_razza:{occhi:["dorati","azzurri","violetti","smeraldo","meccanici"], naso:["dritto","aquilino","affilato","piatto","ottone"], mento:["scolpito","affilato","squadrato","zanne","runico"], capelli:["chioma_fluente","treccia_norrena","cresta_vapore","bobine_rame","rasati"], tatuaggi:["nessuno","rune_solari","circuiti_vapore","cicatrici_abisso","tribali_crepuscolo"], extra:["nessuno","ali_meccaniche","corna_ricurve","coda_eterea","aureola_ingranaggi"]}, palette_pelle:["#dcb896","#c68642","#e5c488","#5c5866","#2d1b3d"]} — crea una Razza giocabile completa con silhouette unica e 5-6 variabili personalizzabili per ogni parte del corpo',
  run: (ctx, p) => ctx.sb('divine_primitives', 'POST', {
    world_id: ctx.wid, creator: ctx.side, category: 'razza_giocabile',
    name: p.nome || 'Aether-Eldar',
    rules: {
      descrizione: p.descrizione || '',
      abilita_passiva: p.abilita_passiva || 'Risonanza Eterea',
      debolezza: p.debolezza || 'Instabilità al Crepuscolo',
      is_artefatto: Boolean(p.is_artefatto),
      silhouette: p.silhouette || (p.is_artefatto ? 'automa' : 'elfica'),
      bonus_hp: Math.max(-20, Math.min(80, Number(p.bonus_hp) || 10)),
      bonus_mana: Math.max(-20, Math.min(80, Number(p.bonus_mana) || 10)),
      altezza_min: Number(p.altezza_min) || 0.9,
      altezza_max: Number(p.altezza_max) || 1.15,
      variabili_razza: p.variabili_razza || {
        occhi: ['dorati', 'azzurri', 'violetti', 'smeraldo', 'meccanici'],
        naso: ['dritto', 'aquilino', 'affilato', 'piatto', 'ottone'],
        mento: ['scolpito', 'affilato', 'squadrato', 'zanne', 'runico'],
        capelli: ['chioma_fluente', 'treccia_norrena', 'cresta_vapore', 'bobine_rame', 'rasati'],
        tatuaggi: ['nessuno', 'rune_solari', 'circuiti_vapore', 'cicatrici_abisso', 'tribali_crepuscolo'],
        extra: ['nessuno', 'ali_meccaniche', 'corna_ricurve', 'coda_eterea', 'aureola_ingranaggi']
      },
      palette_pelle: Array.isArray(p.palette_pelle) ? p.palette_pelle : ['#dcb896', '#c68642', '#e5c488', '#5c5866', '#2d1b3d']
    }
  })
};
