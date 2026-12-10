import tseslint from 'typescript-eslint'

export default [
  { ignores: ['dist/**', 'playwright-report/**', 'test-results/**'] },
  { files: ['**/*.{js,mjs,ts}'], rules: { 'no-debugger': 'error' } },
  ...tseslint.configs.recommended,
]
