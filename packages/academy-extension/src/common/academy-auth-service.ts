export const AcademyAuthService = Symbol('AcademyAuthService');

export interface AcademySession {
    userId: string;
    email?: string;
    expiresAt?: number;
}

export interface AcademyAuthService {
    getSession(): Promise<AcademySession | undefined>;
    getSignInUrl(returnTo?: string): Promise<string>;
    signOut(): Promise<void>;
}

/**
 * Narrow interface a future @supabase/supabase-js adapter can implement.
 * The desktop extension deliberately does not know or persist service-role keys.
 */
export interface SupabaseAuthClientAdapter {
    getSession(): Promise<AcademySession | undefined>;
    signOut(): Promise<void>;
}

export class SupabaseReadyAcademyAuthService implements AcademyAuthService {
    constructor(
        private readonly signInUrl: string,
        private readonly adapter?: SupabaseAuthClientAdapter
    ) {}

    getSession(): Promise<AcademySession | undefined> {
        return this.adapter?.getSession() ?? Promise.resolve(undefined);
    }

    async getSignInUrl(returnTo?: string): Promise<string> {
        const url = new URL(this.signInUrl);
        if (returnTo) {
            url.searchParams.set('desktop_return_to', returnTo);
        }
        return url.toString();
    }

    async signOut(): Promise<void> {
        await this.adapter?.signOut();
    }
}
