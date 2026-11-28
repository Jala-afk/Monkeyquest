// Monkey Quest - Vite configuration
// Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
  build: { chunkSizeWarningLimit: 1200 },
})
