import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "node",
    globals: true,
    server: { deps: { inline: [/@csstools\/css-calc/, /std-env/] } },
    setupFiles: ['./test/setup.ts'],
    alias: {
      '@': path.resolve(process.cwd(), './src'),
    },
    include: ['**/*.test.{ts,tsx}'],
    // Las worktrees de otras sesiones de Claude Code viven en .claude/worktrees
    // y traen su propia copia de los tests; sin esto se corren dos veces y
    // fallan por no tener el entorno de esa copia.
    exclude: [...configDefaults.exclude, '.claude/**'],
  },
})
