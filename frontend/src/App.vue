<script setup>
import { useRouter } from 'vue-router';
import { auth } from './store.js';

const router = useRouter();
function logout() {
  auth.clear();
  router.push('/login');
}
</script>

<template>
  <header v-if="auth.isAuthed()" class="topbar">
    <div class="brand">
      <span class="dot on"></span>
      <h1>Meta Bot · Dashboard</h1>
    </div>
    <nav class="nav">
      <router-link to="/dashboard">Dashboard</router-link>
      <router-link to="/config">Configuration</router-link>
      <span class="who">{{ auth.user?.email }}</span>
      <button class="btn ghost sm" @click="logout">Déconnexion</button>
    </nav>
  </header>
  <router-view />
</template>
