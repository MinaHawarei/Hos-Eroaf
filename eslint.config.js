import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['dist', 'dist-electron', 'release', 'node_modules', 'build', 'resources/content', 'patches'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/core/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '**/components/**',
                '**/pages/**',
                '**/hooks/**',
                '**/services/**',
                '**/electron/**',
                'electron',
                'electron/*',
                '@/components/**',
                '@/pages/**',
                '@/hooks/**',
                '@/services/**',
              ],
              message: 'Core business logic must not import from renderer (components, pages, hooks, services) or electron.',
            },
          ],
        },
      ],
    },
  },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-empty': ['warn', { allowEmptyCatch: true }],
    },
  }
);
