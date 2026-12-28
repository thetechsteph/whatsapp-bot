/**
 * Test environment. This file MUST be imported first by every test:
 * it sets the environment variables BEFORE the bot's config is loaded.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env['OWNER_NUMBER'] = '2348000000001';
process.env['OWNER_NAME'] = 'Test Owner';
process.env['PREFIX'] = '.';
process.env['LOG_LEVEL'] = 'error';
const testDataDir = mkdtempSync(join(tmpdir(), 'knight-test-'));

process.env['DATA_DIR'] = testDataDir;

mkdirSync(testDataDir, { recursive: true });

writeFileSync(
    join(testDataDir, 'access.json'),
    JSON.stringify({
        mode: 'private',
        approvedUsers: [
            '2348000000002@s.whatsapp.net',
            '7770002@lid',
            '2348000000003@s.whatsapp.net',
            '7770003@lid',
        ],
        blockedUsers: [],
    }, null, 2),
);
// Optional integrations are deliberately NOT configured, so we can check they stay hidden.
for (const key of ['OPENWEATHER_API_KEY', 'TRANSLATE_API_URL', 'ENABLE_SHORTLINK', 'BROADCAST_JIDS', 'RESTART_ENABLED']) {
    delete process.env[key];
}
