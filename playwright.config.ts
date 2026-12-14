import { defineConfig } from '@playwright/test'
import {existsSync} from 'node:fs'
const chrome=process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const remote=process.env.QARA_URL
export default defineConfig({
  testDir:'./e2e', outputDir:'.work/qa/playwright', workers:1, timeout:100000,
  expect:{timeout:15000},
  use:{baseURL:remote||'http://127.0.0.1:4186/', launchOptions:existsSync(chrome)?{executablePath:chrome}:{}},
  webServer:remote?undefined:{command:'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4186 --strictPort',port:4186,reuseExistingServer:false,timeout:60000},
  reporter:'list'
})
