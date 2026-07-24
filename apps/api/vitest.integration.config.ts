import { defineConfig } from 'vitest/config'
import { alias } from './vitest.shared'

export default defineConfig({
  resolve: {
    alias,
  },
  test: {
    include: ['test/integration/**/*.int.spec.ts'],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 180_000,
  },
})
