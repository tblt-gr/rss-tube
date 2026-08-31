import { configDefaults, defineConfig } from 'vitest/config'
import { alias } from './vitest.shared'

export default defineConfig({
  resolve: {
    alias,
  },
  test: {
    exclude: [...configDefaults.exclude, '**/*.int.spec.ts'],
    coverage: {
      thresholds: {
        statements: 80,
        branches: 73,
        functions: 68,
        lines: 80,
      },
    },
  },
})
