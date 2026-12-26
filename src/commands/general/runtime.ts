import os from 'node:os';

import { startedAt } from '../../core/lifecycle.js';
import { formatBytes, formatDuration } from '../../utils/format.js';
import type { Command } from '../types.js';

export const runtimeCommand: Command = {
    name: 'runtime',
    description: 'Display runtime information.',
    category: 'general',
    async run(ctx) {
        const memory = process.memoryUsage();
        await ctx.reply(
            [
                '⚙️ *Runtime*',
                `Node.js: ${process.version}`,
                `Platform: ${os.platform()} ${os.arch()}`,
                `Memory: ${formatBytes(memory.rss)} (heap ${formatBytes(memory.heapUsed)})`,
                `Uptime: ${formatDuration(Date.now() - startedAt)}`,
            ].join('\n'),
        );
    },
};
