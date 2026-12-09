import { db } from './supabase.js';

export const authService = {
    async signIn(email, password) {
        const { data, error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return data;
    },

    async signOut() {
        const { error } = await db.auth.signOut();
        if (error) throw error;
        window.location.href = '/login.html';
    },

    async getCurrentProfile() {
        const { data: { session } } = await db.auth.getSession();
        if (!session) return null;

        const { data, error } = await db
            .from('lawyers')
            .select('*')
            .eq('id', session.user.id)
            .single();

        if (error) throw error;
        return data;
    },

    async requireRole(allowedRole) {
        const profile = await this.getCurrentProfile();
        if (!profile || profile.role !== allowedRole) {
            window.location.href = '/login.html';
            return null;
        }
        return profile;
    }
};
