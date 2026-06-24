<script setup>
import { ref, onMounted } from 'vue';
import api from '../api.js';

const pages = ref([]);
const users = ref([]);
const vaultReady = ref(true);
const editing = ref(null);
const saveMsg = ref('');

const newUser = ref({ email: '', password: '' });
const userMsg = ref('');

async function loadPages() {
  const { data } = await api.get('/api/config/pages');
  pages.value = data.pages;
  vaultReady.value = data.vaultReady;
}
async function loadUsers() {
  const { data } = await api.get('/api/config/users');
  users.value = data.users;
}

function edit(p) {
  editing.value = {
    id: p.id,
    slug: p.slug,
    name: p.name,
    fbPageId: p.fbPageId || '',
    fbUrl: p.fbUrl || '',
    adAccountId: p.adAccountId || '',
    enabled: p.enabled,
    hasToken: p.hasToken,
    pageAccessToken: '',
  };
  saveMsg.value = '';
}

async function savePage() {
  saveMsg.value = 'enregistrement…';
  const body = { ...editing.value };
  if (!body.pageAccessToken) delete body.pageAccessToken; // conserve l'existant
  try {
    await api.post('/api/config/pages', body);
    saveMsg.value = 'enregistré ✓';
    editing.value = null;
    await loadPages();
  } catch (err) {
    saveMsg.value = 'erreur : ' + (err.response?.data?.error || err.message);
  }
}

async function removePage(id) {
  if (!confirm('Supprimer cette page ?')) return;
  await api.delete(`/api/config/pages/${id}`);
  await loadPages();
}

async function addUser() {
  userMsg.value = '';
  try {
    await api.post('/api/config/users', newUser.value);
    newUser.value = { email: '', password: '' };
    userMsg.value = 'compte créé ✓';
    await loadUsers();
  } catch (err) {
    userMsg.value = 'erreur : ' + (err.response?.data?.error || err.message);
  }
}

async function removeUser(id) {
  if (!confirm('Supprimer ce compte ?')) return;
  try {
    await api.delete(`/api/config/users/${id}`);
    await loadUsers();
  } catch (err) {
    userMsg.value = 'erreur : ' + (err.response?.data?.error || err.message);
  }
}

onMounted(() => {
  loadPages();
  loadUsers();
});
</script>

<template>
  <main>
    <div v-if="!vaultReady" class="card alert" style="border-color:var(--amber);margin-bottom:18px">
      <div class="k">⚠️ Coffre de chiffrement non configuré</div>
      <div class="sub">Définis <code>ENCRYPTION_KEY</code> dans le <code>.env</code> pour pouvoir enregistrer des tokens.</div>
    </div>

    <!-- PAGES -->
    <div class="section-title">Pages Facebook / Instagram</div>
    <p class="hint">Colle le Page Access Token de chaque page pour l'activer. Le token n'est jamais réaffiché (write-only, chiffré au repos). L'Instagram lié est détecté automatiquement.</p>

    <div class="card" style="padding:0;overflow:hidden">
      <table>
        <thead>
          <tr><th>Page</th><th>ID Facebook</th><th>Token</th><th>Instagram</th><th>Actif</th><th></th></tr>
        </thead>
        <tbody>
          <tr v-for="p in pages" :key="p.id">
            <td>{{ p.name }}</td>
            <td class="muted">{{ p.fbPageId || '—' }}</td>
            <td><span class="pill" :class="p.hasToken ? 'ok' : 'no'">{{ p.hasToken ? 'défini' : 'manquant' }}</span></td>
            <td class="muted">{{ p.igId || '—' }}</td>
            <td>{{ p.enabled ? 'oui' : 'non' }}</td>
            <td style="text-align:right;white-space:nowrap">
              <button class="btn ghost sm" @click="edit(p)">Configurer</button>
              <button class="btn danger sm" style="margin-left:6px" @click="removePage(p.id)">Suppr.</button>
            </td>
          </tr>
          <tr v-if="!pages.length"><td colspan="6" class="muted">Aucune page.</td></tr>
        </tbody>
      </table>
    </div>

    <!-- FORM PAGE -->
    <div v-if="editing" class="card" style="margin-top:16px;max-width:560px">
      <div class="section-title" style="margin-top:0">Configurer · {{ editing.name }}</div>
      <label>Nom</label>
      <input v-model="editing.name" />
      <label>ID Facebook (page_id)</label>
      <input v-model="editing.fbPageId" />
      <label>URL Facebook</label>
      <input v-model="editing.fbUrl" />
      <label>Compte publicitaire (ad_account_id, optionnel)</label>
      <input v-model="editing.adAccountId" placeholder="ex: 1513301949745255" />
      <label>Page Access Token</label>
      <input v-model="editing.pageAccessToken" type="password"
             :placeholder="editing.hasToken ? '•••• déjà défini (laisser vide pour conserver)' : 'coller le token de la page'" />
      <label style="display:flex;align-items:center;gap:8px;margin-top:14px">
        <input type="checkbox" v-model="editing.enabled" style="width:auto" /> Activer cette page
      </label>
      <div style="margin-top:16px;display:flex;gap:8px;align-items:center">
        <button class="btn" @click="savePage">Enregistrer</button>
        <button class="btn ghost" @click="editing = null">Annuler</button>
        <span class="muted" style="font-size:12px">{{ saveMsg }}</span>
      </div>
    </div>

    <!-- UTILISATEURS -->
    <div class="section-title" style="margin-top:32px">Accès au dashboard</div>
    <div class="row2">
      <div class="card" style="padding:0;overflow:hidden">
        <table>
          <thead><tr><th>Email</th><th>Rôle</th><th></th></tr></thead>
          <tbody>
            <tr v-for="u in users" :key="u.id">
              <td>{{ u.email }}</td>
              <td class="muted">{{ u.role }}</td>
              <td style="text-align:right"><button class="btn danger sm" @click="removeUser(u.id)">Suppr.</button></td>
            </tr>
            <tr v-if="!users.length"><td colspan="3" class="muted">Aucun compte.</td></tr>
          </tbody>
        </table>
      </div>
      <div class="card">
        <div class="k" style="margin-bottom:4px">Créer un accès</div>
        <label>Email</label>
        <input v-model="newUser.email" type="email" />
        <label>Mot de passe (10 caractères min.)</label>
        <input v-model="newUser.password" type="password" />
        <div style="margin-top:14px;display:flex;gap:8px;align-items:center">
          <button class="btn" @click="addUser">Créer le compte</button>
          <span class="muted" style="font-size:12px">{{ userMsg }}</span>
        </div>
      </div>
    </div>
  </main>
</template>
