<script setup>
import { computed } from 'vue';
import { Line } from 'vue-chartjs';
import {
  Chart,
  Title,
  Tooltip,
  Legend,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Filler,
} from 'chart.js';

Chart.register(Title, Tooltip, Legend, LineElement, PointElement, CategoryScale, LinearScale, Filler);

const props = defineProps({
  title: String,
  labels: { type: Array, default: () => [] },
  data: { type: Array, default: () => [] },
  color: { type: String, default: '#2f81f7' },
});

const chartData = computed(() => ({
  labels: props.labels,
  datasets: [
    {
      label: props.title,
      data: props.data,
      borderColor: props.color,
      backgroundColor: `${props.color}22`,
      fill: true,
      tension: 0.3,
      pointRadius: 2,
      borderWidth: 2,
    },
  ],
}));

const options = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false } },
  scales: {
    x: { ticks: { color: '#8b97a7', maxTicksLimit: 6 }, grid: { color: '#273140' } },
    y: { ticks: { color: '#8b97a7' }, grid: { color: '#273140' }, beginAtZero: true },
  },
};

const hasData = computed(() => props.data.some((v) => v != null));
</script>

<template>
  <div class="chart-wrap">
    <h3>{{ title }}</h3>
    <div class="chart-canvas">
      <Line v-if="hasData" :data="chartData" :options="options" />
      <p v-else class="muted" style="text-align:center;padding-top:60px">Pas encore de données</p>
    </div>
  </div>
</template>
