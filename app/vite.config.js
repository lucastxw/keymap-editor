import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    server: {
      deps: {
        inline: ['@zmkfirmware/zmk-studio-ts-client']
      }
    }
  }
})
