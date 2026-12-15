import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { languagePlugin } from './server/language/api.ts'
import { harvestPlugin } from './server/harvest/api.ts'
import { interpreterPlugin } from './server/interpreter.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load server credentials and harvest configuration from .env.local or the shell.
  // Only the dev server reads it; it is never exposed to browser code.
  const env = loadEnv(mode, process.cwd(), ['ANTHROPIC_', 'OPENROUTER_', 'HARVEST_'])
  for (const [k, v] of Object.entries(env)) process.env[k] ??= v
  return { optimizeDeps: { include: ['@react-three/rapier', '@dimforge/rapier3d-compat'] }, plugins: [react(), interpreterPlugin(), harvestPlugin(), languagePlugin()] }
})
