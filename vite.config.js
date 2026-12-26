import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  optimizeDeps: { include: ["axios"] },
  server: {proxy:{'/api/v1':{target:'http://127.0.0.1:5100',changeOrigin:false}}}
})
