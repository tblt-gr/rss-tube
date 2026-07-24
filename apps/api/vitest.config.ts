import { configDefaults, defineConfig } from 'vitest/config'
import { alias } from './vitest.shared'

export default defineConfig({
  resolve: {
    alias,
  },
  test: {
    exclude: [...configDefaults.exclude, '**/*.int.spec.ts'],
  },
})
