import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { interpreterPlugin } from './server/interpreter.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Let ANTHROPIC_API_KEY (or ANTHROPIC_AUTH_TOKEN) come from .env.local as well as the shell.
  // Only the dev server reads it; it is never exposed to browser code.
  const env = loadEnv(mode, process.cwd(), 'ANTHROPIC_')
  for (const [k, v] of Object.entries(env)) process.env[k] ??= v
  return { optimizeDeps: { include: ['@react-three/rapier', '@dimforge/rapier3d-compat'] }, plugins: [react(), interpreterPlugin()] }
})
