export const DEFAULT_RACE_VARIANTS = {
  occhi: ['dorati', 'azzurri', 'violetti', 'smeraldo', 'meccanici'],
  naso: ['dritto', 'aquilino', 'affilato', 'piatto', 'ottone'],
  mento: ['scolpito', 'affilato', 'squadrato', 'zanne', 'runico'],
  capelli: ['chioma_fluente', 'treccia_norrena', 'cresta_vapore', 'bobine_rame', 'rasati'],
  tatuaggi: ['nessuno', 'rune_solari', 'circuiti_vapore', 'cicatrici_abisso', 'tribali_crepuscolo'],
  extra: ['nessuno', 'ali_meccaniche', 'corna_ricurve', 'coda_eterea', 'aureola_ingranaggi']
};

export const BASE_RACES = [
  { name: 'Umano', rules: { silhouette: 'umana', descrizione: 'Equilibrato e versatile.' } },
  { name: 'Elfo Silvano', rules: { silhouette: 'elfica', descrizione: 'Orecchie lunghe, grazia solare.' } },
  { name: 'Nano Ingegnere', rules: { silhouette: 'nanica', descrizione: 'Possente, barba intrecciata, maestro d’ottone.' } },
  { name: 'Orco delle Forge', rules: { silhouette: 'orchesca', descrizione: 'Massiccio con zanne possenti.' } },
  { name: 'Stirpe dell’Abisso', rules: { silhouette: 'demoniaca', descrizione: 'Corna, coda e affinità con l’ombra.' } },
  { name: 'Automa d’Ottone', rules: { silhouette: 'automa', is_artefatto: true, descrizione: 'Costrutto meccanico con ingranaggio dorsale.' } }
];
