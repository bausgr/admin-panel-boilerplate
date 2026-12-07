import js from '@eslint/js';
import pluginVue from 'eslint-plugin-vue';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // public/ is Vite's build output.
  { ignores: ['dist/', 'node_modules/', 'public/', 'legacy/', 'src/generated/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    files: ['client/**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
  },
  {
    files: ['client/**/*.{ts,vue}'],
    // TypeScript (vue-tsc) already checks undefined names, including browser globals.
    rules: { 'no-undef': 'off' },
  },
  {
    rules: {
      // Allow intentionally unused args like Express's `_next` in error handlers.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // Formatting is not ESLint's job here; keep the Vue rules about correctness and conventions.
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/html-self-closing': 'off',
      'vue/html-indent': 'off',
      'vue/html-closing-bracket-newline': 'off',
      'vue/multiline-html-element-content-newline': 'off',
    },
  },
);
