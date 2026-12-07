import type { SessionUser } from '@shared/api-types';
import type { LoginInput } from '@shared/schemas';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { api, ApiError } from '@/api/client';

const ROLE_LABELS: Record<SessionUser['role'], string> = {
  ADMIN: 'Administrator',
  STAFF: 'Staff',
  CUSTOMER: 'Customer',
};

/** The signed-in admin and the sidebar's pending-orders badge. */
export const useSessionStore = defineStore('session', () => {
  const user = ref<SessionUser | null>(null);
  /** true once /api/auth/me has answered (signed in or not). */
  const checked = ref(false);
  const pendingOrders = ref(0);

  const firstName = computed(() => user.value?.name.split(' ')[0] ?? '');
  const initials = computed(() =>
    (user.value?.name ?? '')
      .split(/\s+/)
      .map((part) => part[0] ?? '')
      .join('')
      .slice(0, 2)
      .toUpperCase(),
  );
  const roleLabel = computed(() => (user.value ? ROLE_LABELS[user.value.role] : ''));

  /** Who is signed in? Renews an expired access token once; a 401 means signed out. */
  async function load(): Promise<SessionUser | null> {
    try {
      const res = await api<{ user: SessionUser }>('/api/auth/me', { redirectOn401: false });
      user.value = res.user;
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 401) throw err;
      user.value = null;
    } finally {
      checked.value = true;
    }
    return user.value;
  }

  async function login(input: LoginInput): Promise<void> {
    const res = await api<{ user: SessionUser }>('/api/auth/login', { method: 'POST', body: input, refresh: false });
    user.value = res.user;
    checked.value = true;
  }

  async function logout(): Promise<void> {
    await api('/api/auth/logout', { method: 'POST', refresh: false }).catch(() => undefined);
    clear();
  }

  function clear(): void {
    user.value = null;
    pendingOrders.value = 0;
  }

  async function refreshBadge(): Promise<void> {
    try {
      pendingOrders.value = (await api<{ pendingOrders: number }>('/api/stats/badges')).pendingOrders;
    } catch {
      // The badge is optional; keep the last value.
    }
  }

  return { user, checked, pendingOrders, firstName, initials, roleLabel, load, login, logout, clear, refreshBadge };
});
