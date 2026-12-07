<script setup lang="ts">
import { onClickOutside } from '@vueuse/core';
import { useTemplateRef } from 'vue';
import { useRouter } from 'vue-router';
import { useSessionStore } from '@/stores/session';

const menuOpen = defineModel<boolean>('menuOpen', { required: true });
defineProps<{ sidebarOpen: boolean }>();
defineEmits<{ openSidebar: [] }>();

const session = useSessionStore();
const router = useRouter();
const wrap = useTemplateRef('wrap');
const profileButton = useTemplateRef('profileButton');
const sidebarToggle = useTemplateRef('sidebarToggle');

onClickOutside(wrap, () => (menuOpen.value = false));

function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null;
  if (next && !wrap.value?.contains(next)) menuOpen.value = false;
}

async function logout() {
  await session.logout();
  await router.replace({ name: 'login' });
}

defineExpose({
  focusProfileButton: () => profileButton.value?.focus(),
  focusSidebarToggle: () => sidebarToggle.value?.focus(),
});
</script>

<template>
  <header class="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
    <button
      ref="sidebarToggle"
      type="button"
      class="-ml-1 rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 lg:hidden"
      aria-label="Open menu"
      aria-controls="sidebar"
      :aria-expanded="sidebarOpen"
      @click="$emit('openSidebar')"
    >
      <i aria-hidden="true" class="fas fa-bars text-lg"></i>
    </button>
    <div class="ml-auto flex items-center gap-1 sm:gap-2">
      <div ref="wrap" class="relative" @focusout="onFocusOut">
        <button
          ref="profileButton"
          type="button"
          class="flex items-center gap-2 rounded-lg p-1.5 hover:bg-slate-100"
          :aria-expanded="menuOpen"
          aria-controls="profileMenu"
          @click="menuOpen = !menuOpen"
        >
          <span class="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700" aria-hidden="true">{{ session.initials }}</span>
          <span class="hidden text-sm font-medium md:inline">{{ session.user?.name }}</span>
          <span class="sr-only md:hidden">{{ session.user?.name }}, account menu</span>
          <i aria-hidden="true" class="fas fa-chevron-down hidden text-[10px] text-slate-400 md:inline"></i>
        </button>
        <div
          v-show="menuOpen"
          id="profileMenu"
          class="absolute right-0 z-30 mt-2 w-52 rounded-xl border border-slate-200 bg-white py-1.5 text-sm shadow-lg"
        >
          <button
            type="button"
            class="flex w-full items-center gap-3 px-4 py-2 text-left text-rose-700 hover:bg-rose-50 focus:bg-rose-50"
            @click="logout"
          >
            <i aria-hidden="true" class="fas fa-arrow-right-from-bracket w-4"></i>Log out
          </button>
        </div>
      </div>
    </div>
  </header>
</template>
