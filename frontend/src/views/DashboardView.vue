<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue';
import api from '../api.js';
import StatCard from '../components/StatCard.vue';
import LineChart from '../components/LineChart.vue';

const CHART_METRICS = [
  { key: 'page_impressions', title: 'Vues / Impressions', color: '#2f81f7' },
  { key: 'page_impressions_unique', title: 'Couverture', color: '#2ea043' },
  { key: 'page_post_engagements', title: 'Interactions', color: '#d29922' },
  { key: 'page_fan_adds', title: 'Nouveaux abonnés', color: '#c13584' },
];

const tabs = ref([{ id: 'all', name: 'Récap', recap: true }]);
const active = ref('all');
const data = ref(null);
const series = ref({});
const conn = ref('…');
const refreshing = ref(false);
const refreshMsg = ref('');
let metricsTimer = null;
let seriesTimer = null;
let refreshMs = 5000;

function fmt(v) {
  if (v == null || v === '') return '—';
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString('fr-FR') : String(v);
}

function labelChannel(c) {
  if (c === 'messenger') return 'Messenger';
  if (c === 'facebook_comment') return 'Commentaires';
  return c || '—';
}

function seriesFor(metric) {
  const arr = series.value[metric] || [];
  return {
    labels: arr.map((p) => new Date(p.t).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })),
    data: arr.map((p) => p.v),
  };
}

async function loadPages() {
  try {
    const { data: d } = await api.get('/api/pages');
    tabs.value = [
      { id: 'all', name: 'Récap', recap: true },
      ...d.pages.map((p) => ({ id: p.id, name: p.name, enabled: p.enabled, hasToken: p.hasToken })),
    ];
  } catch {
    /* géré par l'intercepteur */
  }
}

async function loadMetrics() {
  try {
    const { data: d } = await api.get('/api/metrics', { params: { page: active.value } });
    data.value = d;
    conn.value = 'connecté';
    if (d.meta?.refreshMs && d.meta.refreshMs !== refreshMs) {
      refreshMs = d.meta.refreshMs;
      startMetricsTimer();
    }
  } catch (err) {
    conn.value = 'hors ligne';
  }
}

async function loadSeries() {
  try {
    const { data: d } = await api.get('/api/timeseries', {
      params: { page: active.value, metrics: CHART_METRICS.map((m) => m.key).join(','), days: 14 },
    });
    series.value = d.series || {};
  } catch {
    series.value = {};
  }
}

async function refreshInsights() {
  refreshing.value = true;
  refreshMsg.value = 'appel Graph API…';
  try {
    const { data: d } = await api.post('/api/refresh-insights');
    refreshMsg.value = d.cached
      ? `en cache (${Math.ceil((d.cooldownRemainingMs || 0) / 1000)}s)`
      : 'rafraîchi (toutes pages) ' + new Date().toLocaleTimeString('fr-FR');
    await loadMetrics();
  } catch (err) {
    refreshMsg.value = 'erreur : ' + (err.response?.data?.error || err.message);
  } finally {
    setTimeout(() => { refreshing.value = false; }, 3000);
  }
}

function startMetricsTimer() {
  if (metricsTimer) clearInterval(metricsTimer);
  metricsTimer = setInterval(loadMetrics, refreshMs);
}

function selectTab(id) {
  active.value = id;
}

watch(active, async () => {
  data.value = null;
  series.value = {};
  await Promise.all([loadMetrics(), loadSeries()]);
});

onMounted(async () => {
  await loadPages();
  await Promise.all([loadMetrics(), loadSeries()]);
  startMetricsTimer();
  seriesTimer = setInterval(loadSeries, 60000);
});

onUnmounted(() => {
  if (metricsTimer) clearInterval(metricsTimer);
  if (seriesTimer) clearInterval(seriesTimer);
});
</script>

<template>
  <main>
    <div class="tabs">
      <div
        v-for="t in tabs"
        :key="t.id"
        class="tab"
        :class="{ active: active === t.id, recap: t.recap }"
        @click="selectTab(t.id)"
      >
        {{ t.name }}
        <span v-if="!t.recap && !t.hasToken" class="off">· token manquant</span>
      </div>
    </div>

    <template v-if="data">
      <!-- ACTIVITE BOT -->
      <div class="section-title">Activité du bot <span class="badge live">temps réel</span></div>
      <div class="grid c4">
        <StatCard label="Messages reçus (24h)" :value="fmt(data.bot.inbound.h24)" :sub="fmt(data.bot.inbound.h1) + ' sur 1h'" />
        <StatCard label="Réponses envoyées (24h)" :value="fmt(data.bot.outbound.sent)" :sub="fmt(data.bot.outbound.sentRetry) + ' via retry'" />
        <StatCard label="Échecs d'envoi (24h)" :value="fmt(data.bot.outbound.failed)" :variant="data.bot.outbound.failed > 0 ? 'alert' : 'warn'" sub="à surveiller" />
        <StatCard label="Taux de réponse auto" :value="data.bot.autoReplyRate + ' %'" />
      </div>
      <div class="grid c3" style="margin-top:14px">
        <StatCard label="Conversations" :value="fmt(data.conversations.total)" :sub="fmt(data.conversations.active24h) + ' actives 24h'" />
        <StatCard label="Prise en main humaine" :value="fmt(data.conversations.human)" sub="conversations" />
        <div class="card">
          <div class="k">Par canal (24h)</div>
          <div class="chips" style="margin-top:6px">
            <span v-for="c in data.bot.byChannel" :key="c.channel" class="chip">{{ labelChannel(c.channel) }} <b>{{ fmt(c.n) }}</b></span>
            <span v-if="!data.bot.byChannel.length" class="muted">aucun</span>
          </div>
        </div>
      </div>

      <!-- COURBES -->
      <div class="section-title">Évolution temporelle (14 jours) <span class="badge snap">snapshot Meta</span></div>
      <div class="grid c2">
        <LineChart
          v-for="m in CHART_METRICS"
          :key="m.key"
          :title="m.title"
          :color="m.color"
          :labels="seriesFor(m.key).labels"
          :data="seriesFor(m.key).data"
        />
      </div>

      <!-- ANALYTICS SNAPSHOT -->
      <div class="section-title">
        Analytics Meta <span class="badge snap">dernier relevé</span>
        <button class="btn sm" :disabled="refreshing" @click="refreshInsights">↻ Rafraîchir</button>
        <span class="muted" style="font-size:12px">{{ refreshMsg }}</span>
      </div>
      <div class="grid c6">
        <StatCard mini label="Vues" :value="fmt(data.analytics.page.page_impressions)" />
        <StatCard mini label="Couverture" :value="fmt(data.analytics.page.page_impressions_unique)" />
        <StatCard mini label="Interactions" :value="fmt(data.analytics.page.page_post_engagements)" />
        <StatCard mini label="Nouv. abonnés" :value="fmt(data.analytics.page.page_fan_adds)" />
        <StatCard mini label="Dépense pub" :value="data.analytics.ads.spend != null ? fmt(data.analytics.ads.spend) + ' €' : '—'" />
        <StatCard mini label="Clics pub" :value="fmt(data.analytics.ads.clicks)" />
      </div>

      <!-- FILE SYSTEME -->
      <div class="section-title">File d'attente &amp; système <span class="badge live">temps réel</span></div>
      <div class="grid c6">
        <StatCard mini label="En attente" :value="fmt(data.queue.waiting)" />
        <StatCard mini label="Actifs" :value="fmt(data.queue.active)" />
        <StatCard mini label="Différés" :value="fmt(data.queue.delayed)" />
        <StatCard mini variant="ok" label="Terminés" :value="fmt(data.queue.completed)" />
        <StatCard mini variant="warn" label="Échoués" :value="fmt(data.queue.failed)" />
        <StatCard mini label="En pause" :value="fmt(data.queue.paused)" />
      </div>

      <!-- FEED + REPORTS -->
      <div class="row2" style="margin-top:22px">
        <div>
          <div class="section-title">Flux d'événements <span class="badge live">temps réel</span></div>
          <ul class="feed">
            <li v-for="(e, idx) in data.events" :key="idx">
              <span class="lvl" :class="e.level === 'error' ? 'error' : 'info'">{{ e.level }}</span>
              <span class="name">{{ e.name }}</span>
              <span class="time">{{ new Date(e.at).toLocaleTimeString('fr-FR') }}</span>
            </li>
            <li v-if="!data.events.length" class="muted">aucun événement</li>
          </ul>
        </div>
        <div>
          <div class="section-title">Derniers rapports quotidiens</div>
          <ul class="reports">
            <li v-for="(r, idx) in data.reports" :key="idx">
              <div class="muted" style="font-size:11px">{{ r.date }}{{ r.delivered ? ' · envoyé' : ' · non envoyé' }}</div>
              <div>{{ r.summary || '—' }}</div>
            </li>
            <li v-if="!data.reports.length" class="muted">aucun rapport</li>
          </ul>
        </div>
      </div>

      <p class="muted" style="font-size:11px;margin-top:18px">
        {{ conn }} · maj {{ data.meta ? new Date(data.meta.generatedAt).toLocaleTimeString('fr-FR') : '' }}
      </p>
    </template>

    <p v-else class="muted">Chargement…</p>
  </main>
</template>
