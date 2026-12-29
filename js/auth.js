import { state, supabaseClient } from './state.js';
import { scene } from './scene.js';
import { buildAvatarMesh } from './avatars.js';
import { updateHUDWallet } from './ui.js';

export async function initAuthAndProfile() {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session?.user) {
    state.authUser = session.user;
    state.myPlayerId = state.authUser.id;
    const { data: prof } = await supabaseClient.from('profiles').select('*').eq('id', state.myPlayerId).single();
    if (prof) {
      state.myProfile = prof;
      state.myUsername = prof.username || state.myUsername;
      document.getElementById('player-name').innerText = state.myUsername;
      document.getElementById('auth-status').innerHTML = `✅ Connesso come <b>${state.authUser.email}</b> (${prof.role === 'demigod_creator' ? '👑 Semidio Creatore' : 'Eroe'})`;
      if (prof.role === 'demigod_creator') document.getElementById('btn-creator-panel').style.display = 'inline-block';
    }
    const { data: av } = await supabaseClient.from('avatars').select('*').eq('user_id', state.myPlayerId).single();
    if (av?.visual_dna) {
      state.myDNA = av.visual_dna;
      state.myEquipped = av.equipped_items || {};
      scene.remove(state.myAvatarMesh);
      state.animatedEntities = state.animatedEntities.filter(a => {
        if (a.customTick) return true;
        let node = a.mesh;
        while (node && node !== scene) node = node.parent;
        return node === scene;
      });
      state.myAvatarMesh = buildAvatarMesh(state.myDNA, state.myEquipped, state.myUsername);
      state.myAvatarMesh.position.set(av.pos_x || 0, 0, av.pos_z || 65);
      scene.add(state.myAvatarMesh);
    }
  }
  updateHUDWallet();
}

export async function loginUser() {
  const box = document.getElementById('auth-status');
  const email = (document.getElementById('auth-email')?.value || '').trim();
  const password = document.getElementById('auth-pass')?.value || '';
  if (!email || password.length < 6) {
    if (box) box.innerHTML = '⚠️ Inserisci email valida e password di almeno 6 caratteri.';
    return;
  }
  if (box) box.innerHTML = '⏳ Accesso a Supabase in corso...';
  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) { if (box) box.innerHTML = '❌ ' + error.message; return; }
  if (box) box.innerHTML = '✅ Connesso! Ricarico...';
  setTimeout(() => location.reload(), 500);
}

export async function registerUser() {
  const box = document.getElementById('auth-status');
  const email = (document.getElementById('auth-email')?.value || '').trim();
  const password = document.getElementById('auth-pass')?.value || '';
  if (!email || password.length < 6) {
    if (box) box.innerHTML = '⚠️ Inserisci email valida e password di almeno 6 caratteri.';
    return;
  }
  if (box) box.innerHTML = '⏳ Registrazione su Supabase in corso...';
  const { data, error } = await supabaseClient.auth.signUp({ email, password });
  if (error) { if (box) box.innerHTML = '❌ ' + error.message; return; }
  if (data?.user) {
    await supabaseClient.from('profiles').upsert({ id: data.user.id, username: state.myUsername, copper_balance: 2500 });
    if (data.session) setTimeout(() => location.reload(), 500);
    else if (box) box.innerHTML = '📩 Account creato! Conferma l’email e poi premi Accedi.';
  }
}

export async function logoutUser() {
  await supabaseClient.auth.signOut();
  location.reload();
}

export function toggleP2P() {
  state.myProfile.p2p_bandwidth_active = !state.myProfile.p2p_bandwidth_active;
  const btn = document.getElementById('btn-p2p');
  if (btn) {
    btn.innerText = state.myProfile.p2p_bandwidth_active
      ? '🟢 Condivisione Banda P2P: ATTIVA (+5 Rame/min)'
      : '🔌 Attiva Condivisione Banda P2P';
  }
}

setInterval(async () => {
  if (state.myProfile.p2p_bandwidth_active) {
    state.myProfile.copper_balance = (Number(state.myProfile.copper_balance) || 0) + 5;
    updateHUDWallet();
    if (state.authUser) {
      await supabaseClient.from('profiles').update({ copper_balance: state.myProfile.copper_balance }).eq('id', state.myPlayerId);
    }
  }
}, 60000);
