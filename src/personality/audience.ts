/**
 * Works out WHO the knight is speaking to, which decides the tone of its replies.
 * (This only picks words. It never decides what anyone is allowed to do.)
 */
import type { CommandContext } from '../commands/types.js';
import type { Audience } from './lines.js';

const cache = new WeakMap<CommandContext, Audience>();

/**
 * empress - the bot owner
 * admin   - an admin of the group the message came from
 * member  - everyone else
 * (A "challenger" is not a kind of person but a moment: see the owner-only refusal.)
 */
export async function audienceOf(ctx: CommandContext): Promise<Audience> {
    const known = cache.get(ctx);
    if (known) return known;

    let audience: Audience = 'member';
    if (ctx.isOwner) {
        audience = 'empress';
    } else if (ctx.isGroup) {
        try {
            audience = (await ctx.group()).senderIsAdmin ? 'admin' : 'member';
        } catch {
            audience = 'member'; // if group info is unavailable, stay neutral
        }
    }
    cache.set(ctx, audience);
    return audience;
}
