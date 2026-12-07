<script setup lang="ts">
import { nextTick, useTemplateRef, watch } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import { useSessionStore } from '@/stores/session';

const props = defineProps<{ open: boolean }>();
defineEmits<{ close: [] }>();

interface NavItem {
  to: RouteLocationRaw;
  icon: string;
  label: string;
  badge?: boolean;
}

const NAV: { section: string; items: NavItem[] }[] = [
  { section: 'Overview', items: [{ to: { name: 'dashboard' }, icon: 'fa-gauge-high', label: 'Dashboard' }] },
  {
    section: 'Manage',
    items: [
      { to: { name: 'users' }, icon: 'fa-users', label: 'Users' },
      { to: { name: 'products' }, icon: 'fa-box', label: 'Products' },
      { to: { name: 'orders' }, icon: 'fa-cart-shopping', label: 'Orders', badge: true },
    ],
  },
];

const session = useSessionStore();
const closeButton = useTemplateRef('closeButton');

// Opening the drawer moves focus into it.
watch(
  () => props.open,
  async (open) => {
    if (!open) return;
    await nextTick();
    closeButton.value?.focus();
  },
);
</script>

<template>
  <div>
    <div v-if="open" class="fixed inset-0 z-30 bg-slate-900/50 lg:hidden" aria-hidden="true" @click="$emit('close')"></div>
    <!-- invisible keeps the closed drawer out of the tab order on small screens. -->
    <aside
      id="sidebar"
      :class="[
        'fixed inset-y-0 left-0 z-40 flex h-full w-64 flex-col bg-slate-900 text-slate-300 transition-transform duration-200 lg:visible lg:static lg:translate-x-0',
        open ? 'visible translate-x-0' : 'invisible -translate-x-full',
      ]"
      aria-label="Sidebar"
    >
      <div class="flex h-16 items-center justify-between px-6">
        <RouterLink :to="{ name: 'dashboard' }" class="flex items-center gap-2.5 text-white">
          <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-sm"><i aria-hidden="true" class="fas fa-shield-halved"></i></span>
          <span class="text-lg font-semibold tracking-tight">AdminPanel</span>
        </RouterLink>
        <button ref="closeButton" type="button" class="rounded-md p-2 text-slate-400 hover:text-white lg:hidden" aria-label="Close menu" @click="$emit('close')">
          <i aria-hidden="true" class="fas fa-xmark"></i>
        </button>
      </div>
      <nav class="flex-1 overflow-y-auto px-3 py-4" aria-label="Main">
        <template v-for="(group, index) in NAV" :key="group.section">
          <p :class="['px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400', { 'pt-6': index > 0 }]">{{ group.section }}</p>
          <ul class="space-y-0.5 text-sm">
            <li v-for="item in group.items" :key="item.label">
              <RouterLink
                :to="item.to"
                class="nav-link relative flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 hover:bg-white/5 hover:text-white"
              >
                <span class="flex items-center gap-3"><i aria-hidden="true" :class="['fas w-4 text-center', item.icon]"></i>{{ item.label }}</span>
                <span
                  v-if="item.badge && session.pendingOrders > 0"
                  class="rounded-full bg-brand-500/20 px-2 py-0.5 text-[11px] font-medium text-indigo-300"
                >
                  {{ session.pendingOrders }}<span class="sr-only"> pending</span>
                </span>
              </RouterLink>
            </li>
          </ul>
        </template>
      </nav>
      <div class="border-t border-white/10 p-4">
        <div class="flex items-center gap-3">
          <span class="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500 text-sm font-semibold text-white" aria-hidden="true">{{ session.initials }}</span>
          <div class="min-w-0">
            <p class="truncate text-sm font-medium text-white">{{ session.user?.name }}</p>
            <p class="truncate text-xs text-slate-400">{{ session.roleLabel }}</p>
          </div>
        </div>
      </div>
    </aside>
  </div>
</template>
