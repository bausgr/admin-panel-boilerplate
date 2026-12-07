<script setup lang="ts">
import type { User } from '@shared/api-types';
import type { UserRole, UserStatus } from '@shared/schemas';
import { ref } from 'vue';
import { api, errorMessage } from '@/api/client';
import DataPagination from '@/components/DataPagination.vue';
import StatusBadge, { type BadgeColor } from '@/components/StatusBadge.vue';
import { useConfirm } from '@/composables/useConfirm';
import { useListQuery } from '@/composables/useListQuery';
import { useSessionStore } from '@/stores/session';
import { useToastStore } from '@/stores/toast';
import { formatDate, titleCase } from '@/utils/format';
import { filterInputClass } from '@/utils/styles';
import UserFormDialog from './UserFormDialog.vue';

const ROLE_COLORS: Record<UserRole, BadgeColor> = { ADMIN: 'brand', STAFF: 'amber', CUSTOMER: 'slate' };
const STATUS_COLORS: Record<UserStatus, BadgeColor> = { ACTIVE: 'green', INACTIVE: 'slate' };

const session = useSessionStore();
const toast = useToastStore();
const confirm = useConfirm();
const list = useListQuery<User, { role: '' | UserRole; status: '' | UserStatus }>('/api/users', { role: '', status: '' });
const { search, filters, data, loading, error } = list;

const dialogOpen = ref(false);
const editing = ref<User | null>(null);

function openDialog(user: User | null) {
  editing.value = user;
  dialogOpen.value = true;
}

function onSaved(_user: User, created: boolean) {
  toast.show(created ? 'User added.' : 'User updated.');
  void (created ? list.reload() : list.load());
}

async function remove(user: User) {
  const ok = await confirm({ title: 'Delete user?', message: `${user.name} will be permanently deleted.` });
  if (!ok) return;
  try {
    await api(`/api/users/${user.id}`, { method: 'DELETE' });
    toast.show('User deleted.');
    void list.load();
  } catch (err) {
    toast.show(errorMessage(err), 'error');
  }
}
</script>

<template>
  <div class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <h1 class="text-2xl font-semibold tracking-tight text-slate-900">Users</h1>
      <p class="mt-1 text-sm text-slate-500">Admins, staff and customers.</p>
    </div>
    <button
      type="button"
      class="inline-flex items-center gap-2 self-start rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white shadow-xs hover:bg-brand-700 sm:self-auto"
      @click="openDialog(null)"
    >
      <i aria-hidden="true" class="fas fa-plus"></i>Add user
    </button>
  </div>

  <section class="rounded-xl border border-slate-200 bg-white">
    <form class="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row" role="search" @submit.prevent>
      <div class="relative flex-1">
        <label for="search" class="sr-only">Search by name or email</label>
        <i aria-hidden="true" class="fas fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400"></i>
        <input
          id="search"
          v-model="search"
          type="search"
          placeholder="Search by name or email"
          class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-brand-100"
        />
      </div>
      <div>
        <label for="roleFilter" class="sr-only">Role</label>
        <select id="roleFilter" v-model="filters.role" :class="filterInputClass">
          <option value="">All roles</option>
          <option value="ADMIN">Admin</option>
          <option value="STAFF">Staff</option>
          <option value="CUSTOMER">Customer</option>
        </select>
      </div>
      <div>
        <label for="statusFilter" class="sr-only">Status</label>
        <select id="statusFilter" v-model="filters.status" :class="filterInputClass">
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>
    </form>

    <div class="relative overflow-x-auto">
      <table class="w-full text-left text-sm">
        <caption class="sr-only">Users</caption>
        <thead class="border-b border-slate-100 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" class="px-5 py-3 font-medium">Name</th>
            <th scope="col" class="px-5 py-3 font-medium">Role</th>
            <th scope="col" class="px-5 py-3 font-medium">Status</th>
            <th scope="col" class="hidden px-5 py-3 text-right font-medium md:table-cell">Orders</th>
            <th scope="col" class="hidden px-5 py-3 font-medium lg:table-cell">Joined</th>
            <th scope="col" class="px-5 py-3 text-right font-medium"><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100" aria-live="polite">
          <tr v-if="error">
            <td colspan="6" class="px-5 py-8 text-center text-rose-700">{{ error }}</td>
          </tr>
          <tr v-else-if="loading && !data">
            <td colspan="6" class="px-5 py-8 text-center text-slate-500">Loading…</td>
          </tr>
          <tr v-else-if="data && !data.items.length">
            <td colspan="6" class="px-5 py-8 text-center text-slate-500">No users match these filters.</td>
          </tr>
          <template v-else-if="data">
            <tr v-for="u in data.items" :key="u.id" class="hover:bg-slate-50">
              <td class="px-5 py-3">
                <p class="font-medium text-slate-900">
                  {{ u.name }}<span v-if="u.id === session.user?.id" class="text-xs font-normal text-slate-500"> (you)</span>
                </p>
                <p class="text-xs text-slate-500">{{ u.email }}</p>
              </td>
              <td class="px-5 py-3"><StatusBadge :label="titleCase(u.role)" :color="ROLE_COLORS[u.role]" /></td>
              <td class="px-5 py-3"><StatusBadge :label="titleCase(u.status)" :color="STATUS_COLORS[u.status]" /></td>
              <td class="hidden px-5 py-3 text-right tabular-nums text-slate-600 md:table-cell">{{ u._count.orders }}</td>
              <td class="hidden whitespace-nowrap px-5 py-3 text-slate-500 lg:table-cell">{{ formatDate(u.createdAt) }}</td>
              <td class="whitespace-nowrap px-5 py-3 text-right">
                <button type="button" class="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800" :aria-label="`Edit ${u.name}`" @click="openDialog(u)">
                  <i aria-hidden="true" class="fas fa-pen"></i>
                </button>
                <button
                  v-if="u.id !== session.user?.id"
                  type="button"
                  class="rounded-md p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                  :aria-label="`Delete ${u.name}`"
                  @click="remove(u)"
                >
                  <i aria-hidden="true" class="fas fa-trash"></i>
                </button>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
    <DataPagination v-if="data" :info="data" @page="list.setPage" />
  </section>

  <UserFormDialog v-model:open="dialogOpen" :user="editing" @saved="onSaved" />
</template>
