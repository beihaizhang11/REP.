import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'
export default defineConfig({
  plugins: [uni()],
  build: process.env.UNI_PLATFORM==='h5' ? {
    cssCodeSplit:false,
    rollupOptions:{output:{inlineDynamicImports:true}}
  } : {}
})
