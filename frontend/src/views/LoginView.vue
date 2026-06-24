<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import api from '../api.js';
import { auth } from '../store.js';

const router = useRouter();
const email = ref('');
const password = ref('');
const error = ref('');
const loading = ref(false);

async function submit() {
  error.value = '';
  loading.value = true;
  try {
    const { data } = await api.post('/api/auth/login', {
      email: email.value,
      password: password.value,
    });
    auth.set(data.token, data.user);
    router.push('/dashboard');
  } catch (err) {
    error.value =
      err.response?.status === 401
        ? 'Identifiants invalides.'
        : `Erreur : ${err.response?.data?.error || err.message}`;
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="login-wrap">
    <form class="login-card" @submit.prevent="submit">
      <h1>Meta Bot · Dashboard</h1>
      <p>Connecte-toi pour accéder aux statistiques.</p>

      <label>Email</label>
      <input v-model="email" type="email" autocomplete="username" required />

      <label>Mot de passe</label>
      <input v-model="password" type="password" autocomplete="current-password" required />

      <div style="margin-top:18px">
        <button class="btn" type="submit" :disabled="loading" style="width:100%">
          {{ loading ? 'Connexion…' : 'Se connecter' }}
        </button>
      </div>
      <p v-if="error" class="err">{{ error }}</p>
    </form>
  </div>
</template>
