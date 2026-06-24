<script setup>
defineProps({
  label: String,
  value: [String, Number],
  sub: String,
  variant: { type: String, default: '' },
  mini: { type: Boolean, default: false },
});
</script>

<template>
  <div class="card" :class="[variant, { mini }]">
    <div class="k">{{ label }}</div>
    <div class="v">{{ value }}</div>
    <div v-if="sub" class="sub">{{ sub }}</div>
  </div>
</template>
