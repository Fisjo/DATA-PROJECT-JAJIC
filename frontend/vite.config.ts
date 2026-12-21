import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  test: {
    // jsdom simula un navegador para poder pintar las pantallas en los tests.
    environment: 'jsdom',
    // Zona horaria fija: los tests de fechas dan lo mismo en cualquier ordenador.
    env: { TZ: 'Europe/Madrid' },
  },
  plugins: [react(), tailwindcss()],
  server: {
    // En local, /api va a la API FastAPI (cd backend && uvicorn app.main:app --reload).
    proxy: { '/api': 'http://localhost:8000' },
  },
})
