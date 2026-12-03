import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApiApp } from './backend/src/app.ts';
import { env, getSetupStatus } from './backend/src/config/env.ts';
import { ensureConfiguredSuperAdmin } from './backend/src/services/super-admin-bootstrap.ts';
import { startSubscriptionReminderScheduler } from './backend/src/services/subscription-reminder.service.ts';
import { logger } from './backend/src/utils/logger.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startUnifiedServer() {
  const app = createApiApp({ mountNotFound: false });
  const isProd = env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const port = env.PORT || 3000;
  app.listen(port, '0.0.0.0', () => {
    const status = getSetupStatus();
    logger.info(`DevNixEdu Unified Server running on http://0.0.0.0:${port}`, {
      mode: isProd ? 'production' : 'development',
      supabaseConfigured: status.supabaseConfigured,
      smtpConfigured: status.smtpConfigured,
    });
    void ensureConfiguredSuperAdmin();
    startSubscriptionReminderScheduler();
  });
}

startUnifiedServer().catch((err) => {
  console.error('Failed to start DevNixEdu server:', err);
  process.exit(1);
});
