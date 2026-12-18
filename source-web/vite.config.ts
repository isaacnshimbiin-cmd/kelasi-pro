import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Servi sur GitHub Pages sous /kelasi-pro/app/
export default defineConfig({ plugins: [react()], base: '/kelasi-pro/app/' })
