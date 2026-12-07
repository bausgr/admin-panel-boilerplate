<script setup lang="ts">
export type BadgeColor = 'green' | 'amber' | 'slate' | 'rose' | 'brand';

withDefaults(defineProps<{ label: string; color?: BadgeColor }>(), { color: 'slate' });

const STYLES: Record<BadgeColor, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  rose: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  brand: 'bg-brand-50 text-brand-700 ring-brand-600/20',
};
</script>

<template>
  <span :class="['inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', STYLES[color]]">{{ label }}</span>
</template>
