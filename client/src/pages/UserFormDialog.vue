<script setup lang="ts">
import type { User } from '@shared/api-types';
import { userCreateSchema, userUpdateSchema, type UserRole, type UserStatus } from '@shared/schemas';
import { computed, reactive, ref, useTemplateRef, watch } from 'vue';
import { api } from '@/api/client';
import BaseDialog from '@/components/BaseDialog.vue';
import FormField from '@/components/FormField.vue';
import { useFormErrors } from '@/composables/useFormErrors';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '@/utils/styles';

const open = defineModel<boolean>('open', { required: true });
/** null: add a new user. */
const props = defineProps<{ user: User | null }>();
const emit = defineEmits<{ saved: [user: User, created: boolean] }>();

const form = reactive({ name: '', email: '', role: 'CUSTOMER' as UserRole, status: 'ACTIVE' as UserStatus, password: '' });
const saving = ref(false);
const formEl = useTemplateRef('formEl');
const errors = useFormErrors(formEl);
const editing = computed(() => props.user !== null);

// Fill the form each time the dialog opens.
watch(open, (isOpen) => {
  if (!isOpen) return;
  const u = props.user;
  Object.assign(form, {
    name: u?.name ?? '',
    email: u?.email ?? '',
    role: u?.role ?? 'CUSTOMER',
    status: u?.status ?? 'ACTIVE',
    password: '',
  });
  errors.reset();
});

async function save() {
  const { password, ...rest } = form;
  // A blank password means "none" (new user) or "keep the current one" (edit).
  const body = password ? { ...rest, password } : rest;
  if (!(await errors.check(editing.value ? userUpdateSchema : userCreateSchema, body))) return;
  saving.value = true;
  try {
    const saved = props.user
      ? await api<User>(`/api/users/${props.user.id}`, { method: 'PATCH', body })
      : await api<User>('/api/users', { method: 'POST', body });
    open.value = false;
    emit('saved', saved, !props.user);
  } catch (err) {
    await errors.fromError(err);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <BaseDialog v-model:open="open" labelledby="userDialogTitle">
    <form ref="formEl" class="p-6" novalidate @submit.prevent="save">
      <h2 id="userDialogTitle" class="text-lg font-semibold text-slate-900">{{ editing ? 'Edit user' : 'Add user' }}</h2>
      <p v-if="errors.summary.value" class="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">{{ errors.summary.value }}</p>
      <div class="mt-4 space-y-4">
        <FormField id="f-name" v-model="form.name" label="Name" :error="errors.fields.value.name" required maxlength="100" autocomplete="off" autofocus />
        <FormField id="f-email" v-model="form.email" label="Email" :error="errors.fields.value.email" type="email" required maxlength="254" autocomplete="off" />
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label for="f-role" class="block text-sm font-medium text-slate-700">Role</label>
            <select id="f-role" v-model="form.role" :class="inputClass">
              <option value="CUSTOMER">Customer</option>
              <option value="STAFF">Staff</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>
          <div>
            <label for="f-status" class="block text-sm font-medium text-slate-700">Status</label>
            <select id="f-status" v-model="form.status" :class="inputClass">
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>
        <FormField
          id="f-password"
          v-model="form.password"
          label="Password"
          type="password"
          minlength="8"
          maxlength="200"
          autocomplete="new-password"
          :error="errors.fields.value.password"
          :help="
            editing
              ? 'Leave blank to keep the current password. At least 8 characters.'
              : 'At least 8 characters. Only active admins with a password can sign in.'
          "
        >
          <template #label>Password <span class="font-normal text-slate-500">(optional)</span></template>
        </FormField>
      </div>
      <div class="mt-6 flex justify-end gap-2">
        <button type="button" :class="secondaryButtonClass" @click="open = false">Cancel</button>
        <button type="submit" :class="primaryButtonClass" :disabled="saving">Save</button>
      </div>
    </form>
  </BaseDialog>
</template>
