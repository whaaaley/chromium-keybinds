import { defineConfig } from 'vite-plus'

export default defineConfig({
  // Builds the service worker as one ES module; public/ holds the manifest, copied into dist/ as is.
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'esnext',
    rollupOptions: {
      input: 'src/background.ts',
      output: { entryFileNames: 'background.js', format: 'es' },
    },
  },
  fmt: {
    printWidth: 240,
    semi: false,
    singleQuote: true,
    // decide pins decisions.toml byte for byte, so a reformat would need the user's sign-off again.
    ignorePatterns: ['package.json', 'PLAN.md', 'TODO.md', 'decisions.toml', 'dist/**'],
  },
  lint: {
    plugins: ['typescript', 'unicorn', 'oxc'],
    categories: { perf: 'error' },
    options: { typeAware: true, typeCheck: true },
    rules: {
      curly: ['error', 'multi-line'],
      'typescript/explicit-function-return-type': 'error',
      'typescript/explicit-module-boundary-types': 'error',
      'typescript/no-explicit-any': 'error',
      'typescript/no-non-null-assertion': 'error',
      'typescript/no-unsafe-argument': 'error',
      'typescript/no-unsafe-assignment': 'error',
      'typescript/no-unsafe-call': 'error',
      'typescript/no-unsafe-member-access': 'error',
      'typescript/no-unsafe-return': 'error',
    },
    ignorePatterns: ['**/node_modules/**', 'dist/**'],
  },
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
  },
})
