import { AcademyToDesktopMessage } from './bridge-contracts';

const DEFAULT_ACADEMY_ORIGINS = ['https://academy.genai.works'] as const;

export interface BridgeAuthorization {
    allowed: boolean;
    reason?: string;
}

export class AcademyBridgePolicy {
    private readonly allowedOrigins: ReadonlySet<string>;

    constructor(origins: readonly string[] = DEFAULT_ACADEMY_ORIGINS) {
        this.allowedOrigins = new Set(normalizeAllowedOrigins(origins));
    }

    authorizeIncoming(origin: string, message: AcademyToDesktopMessage): BridgeAuthorization {
        if (!this.allowedOrigins.has(origin)) {
            return { allowed: false, reason: `Origin is not trusted: ${origin || '(empty)'}` };
        }

        // Remote content receives task-level capabilities only. It never receives
        // direct file paths, arbitrary workspace access, a shell, or Node APIs.
        switch (message.type) {
            case 'academy.exercise.start':
            case 'atlas.chat.open':
                return { allowed: true };
            default:
                return { allowed: false, reason: 'Message type has no inbound permission.' };
        }
    }

    isAllowedOrigin(origin: string): boolean {
        return this.allowedOrigins.has(origin);
    }
}

export function normalizeAllowedOrigins(origins: readonly string[]): string[] {
    const normalized = new Set<string>();
    for (const value of origins) {
        try {
            const url = new URL(value);
            const isLocalDevelopment = url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1');
            if (url.protocol !== 'https:' && !isLocalDevelopment) {
                continue;
            }
            if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
                continue;
            }
            normalized.add(url.origin);
        } catch {
            // Ignore malformed origins; fail closed.
        }
    }
    return [...normalized];
}
