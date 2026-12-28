/**
 * THE COMMAND REGISTRY.
 *
 * Collects every command from the category folders and lets the rest of the
 * bot look them up. The menu is generated from this list, so a command that
 * is registered here (and available) automatically shows up in ".menu".
 */
import { CATEGORIES } from '../types/index.js';
import type { CommandCategory } from '../types/index.js';
import { funCommands } from './fun/index.js';
import { generalCommands } from './general/index.js';
import { groupCommands } from './group/index.js';
import { ownerCommands } from './owner/index.js';
import type { Command } from './types.js';
import { utilityCommands } from './utility/index.js';



/** Built on first use (not at import time) because some commands import this file. */
let registry: { all: Command[]; lookup: Map<string, Command> } | undefined;

function build(): { all: Command[]; lookup: Map<string, Command> } {
    const all = [...generalCommands, ...groupCommands, ...utilityCommands, ...funCommands, ...ownerCommands];
    const lookup = new Map<string, Command>();

    for (const command of all) {
        for (const name of [command.name, ...(command.aliases ?? [])]) {
            if (lookup.has(name)) throw new Error(`Duplicate command name or alias: "${name}"`);
            lookup.set(name, command);
        }
    }
    return { all, lookup };
}

const get = () => (registry ??= build());

const isAvailable = (command: Command): boolean => command.isAvailable?.() ?? true;

/** Finds a command by name or alias. Hidden/unavailable commands count as "not found". */
export function findCommand(name: string): Command | undefined {
    const command = get().lookup.get(name.toLowerCase());
    return command && isAvailable(command) ? command : undefined;
}

/** Every available command. Owner commands are only included for the owner. */
export function getVisibleCommands(forOwner: boolean): Command[] {
    return get().all.filter((c) => isAvailable(c) && (forOwner || !c.ownerOnly));
}

/** Every registered command, even unavailable ones (used by tests/docs). */
export const getAllCommands = (): Command[] => get().all;

export { CATEGORIES };
export type { CommandCategory };
