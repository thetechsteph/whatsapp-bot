import {existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {join} from 'node:path';

import {config} from './config.js';
import {logger} from '../utils/logger.js';


export type AccessMode = 'private' | 'public';

export interface AccessData{
    mode: AccessMode;
    approvedUsers: string[];
    blockedUsers: string[];
}

const defaultAccessData: AccessData = {
    mode: 'private',
    approvedUsers: [],
    blockedUsers: [],
};



const file = join(config.dataDir, 'access.json');

function load(): AccessData {
    try {
        if (!existsSync(file)) return { ...defaultAccessData };

        const saved = JSON.parse(readFileSync(file, 'utf8')) as Partial<AccessData>;

        return {
            mode: saved.mode === 'public' ? 'public' : 'private',
            approvedUsers: Array.isArray(saved.approvedUsers)
                ? saved.approvedUsers.filter((user): user is string => typeof user === 'string')
                : [],
            blockedUsers: Array.isArray(saved.blockedUsers)
                ? saved.blockedUsers.filter((user): user is string => typeof user === 'string')
                : [],
        };
    } catch (error) {
        logger.warn(`Could not read ${file}, using defaults: ${String(error)}`);
        return { ...defaultAccessData };
    }
}

const accessData = load();

function save(): void {
    mkdirSync(config.dataDir, { recursive: true });
    writeFileSync(file, JSON.stringify(accessData, null, 2));
}



export function getAccessData(): AccessData {
    return {
        mode: accessData.mode,
        approvedUsers: [...accessData.approvedUsers],
        blockedUsers: [...accessData.blockedUsers],
    };
}

export function isBlocked(identities: string[]): boolean {
    return identities.some(id => accessData.blockedUsers.includes(id));
}

export function isApproved(identities: string[]): boolean {
    return identities.some(id => accessData.approvedUsers.includes(id));
}

export function approveUser(identity: string): void {
    if (!accessData.approvedUsers.includes(identity)) {
        accessData.approvedUsers.push(identity);
    }

    accessData.blockedUsers = accessData.blockedUsers.filter(id => id !== identity);
    save();
}

export function revokeUser(identity: string): void {
    accessData.approvedUsers = accessData.approvedUsers.filter(id => id !== identity);
    save();
}

export function blockUser(identity: string): void {
    accessData.approvedUsers = accessData.approvedUsers.filter(id => id !== identity);

    if (!accessData.blockedUsers.includes(identity)) {
        accessData.blockedUsers.push(identity);
    }

    save();
}

export function unblockUser(identity: string): void {
    accessData.blockedUsers = accessData.blockedUsers.filter(id => id !== identity);
    save();
}

export function setAccessMode(mode: AccessMode): void {
    accessData.mode = mode;
    save();
}