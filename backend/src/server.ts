import { createApiApp } from './app.ts';
import { env, getSetupStatus } from './config/env.ts';
import { startSubscriptionReminderScheduler } from './services/subscription-reminder.service.ts';
import { ensureConfiguredSuperAdmin } from './services/super-admin-bootstrap.ts';
import { logger } from './utils/logger.ts';

const app = createApiApp({ mountNotFound: true });
const port = Number(process.env.BACKEND_PORT || env.PORT || 4000);

app.listen(port, '0.0.0.0', () => {
  const status = getSetupStatus();
  logger.info(`Standalone DevNixEdu API listening on port ${port}`, {
    supabaseConfigured: status.supabaseConfigured,
    smtpConfigured: status.smtpConfigured,
  });
  void ensureConfiguredSuperAdmin();
  startSubscriptionReminderScheduler();
});
