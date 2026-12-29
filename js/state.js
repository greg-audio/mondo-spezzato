const SUPABASE_URL = "https://enjqvmvydhzyrjkxazfn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_QLIgu_drujSyC3pbmEKyCw_ie-kLrdS";

export const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export const state = {
  currentWorld: null,
  authUser: null,
  myPlayerId: localStorage.getItem('ms_player_id') || crypto.randomUUID(),
  myUsername: localStorage.getItem('ms_username') || ('Viandante_' + Math.floor(1000 + Math.random() * 9000)),
  myProfile: { role: 'player', copper_balance: 2500, p2p_bandwidth_active: false },
  myDNA: JSON.parse(localStorage.getItem('ms_dna') || '{"race":"Umano","silhouette":"umana","occhi":"dorati","naso":"dritto","mento":"scolpito","capelli":"chioma_fluente","tatuaggi":"rune_solari","extra":"nessuno","altezza":1.0,"muscolosita":1.0,"color":"#00ffff","isArtifact":false}'),
  myEquipped: JSON.parse(localStorage.getItem('ms_equipped') || '{}'),
  myPet: JSON.parse(localStorage.getItem('ms_pet') || 'null'),
  worldItemsCatalog: [],
  worldEntitiesList: [],
  raceCatalog: {},
  myAvatarMesh: null,
  myPetMesh: null,
  sprintActive: false,
  colliders: [],
  animatedEntities: [],
  interactiveEntities: []
};

localStorage.setItem('ms_player_id', state.myPlayerId);
