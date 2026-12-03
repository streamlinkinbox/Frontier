import {defineConfig} from 'vite'
export default defineConfig({build:{target:'esnext'},esbuild:{target:'esnext'},optimizeDeps:{esbuildOptions:{target:'esnext'}},server:{host:'0.0.0.0',port:5173,allowedHosts:true},preview:{host:'0.0.0.0',port:5173,allowedHosts:true}})
