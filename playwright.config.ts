import { defineConfig } from '@playwright/test'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
export default defineConfig({
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 145000,
  use: { baseURL: 'http://127.0.0.1:4179', launchOptions: { args: ['--enable-unsafe-swiftshader'] } },
  webServer: {
    command: 'npm run preview -- --port 4179 --host 127.0.0.1 --strictPort',
    port: 4179,
    env: {
      PB_DATA_DIR: mkdtempSync(join(tmpdir(), 'prakirti-test-')),
      PB_ADMIN_TOKEN: 'test-only-token',
    },
  },
})
