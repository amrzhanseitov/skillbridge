import { loadConfig } from '../config.js';
import { logger } from '../lib/logger.js';
import { refreshDemoChat } from './demo-chat.js';
import { createPool } from './pool.js';

/** `npm run demo:chat`: refreshes the demo conversation before showing the app (see demo-chat.ts). */
const config = loadConfig();
const db = createPool(config.databaseUrl);

try {
  const result = await refreshDemoChat(db, { env: config.env });
  logger.info(
    result,
    'Demo chat ready: sign in as student@skillbridge.dev or company@skillbridge.dev (password skillbridge) and open Messages',
  );
} catch (err) {
  logger.error({ err }, 'demo chat failed');
  process.exitCode = 1;
} finally {
  await db.end();
}
