/**
 * Test environment. This file MUST be imported first by every test:
 * it sets the environment variables BEFORE the bot's config is loaded.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env['OWNER_NUMBER'] = '2348000000001';
process.env['OWNER_NAME'] = 'Test Owner';
process.env['PREFIX'] = '.';
process.env['LOG_LEVEL'] = 'error';
process.env['DATA_DIR'] = mkdtempSync(join(tmpdir(), 'knight-test-'));
// Optional integrations are deliberately NOT configured, so we can check they stay hidden.
for (const key of ['OPENWEATHER_API_KEY', 'TRANSLATE_API_URL', 'ENABLE_SHORTLINK', 'BROADCAST_JIDS', 'RESTART_ENABLED']) {
    delete process.env[key];
}
