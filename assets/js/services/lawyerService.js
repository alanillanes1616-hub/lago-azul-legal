import { db } from '../core/supabase.js';

export const lawyerService = {
    async getApprovedLawyers({ city = '', specialty = '' } = {}) {
        let query = db
            .from('lawyers')
            .select('id, full_name, specialties, city, years_experience, bio, consultation_mode, rating')
            .eq('status', 'approved')
            .order('rating', { ascending: false });

        if (city) {
            query = query.eq('city', city);
        }

        if (specialty) {
            query = query.contains('specialties', [specialty]);
        }

        const { data, error } = await query;
        if (error) throw error;
        return data;
    },

    async getLawyerById(id) {
        const { data, error } = await db
            .from('lawyers')
            .select('id, full_name, specialties, city, years_experience, bar_registration, bio, consultation_mode, rating')
            .eq('id', id)
            .eq('status', 'approved')
            .single();

        if (error) throw error;
        return data;
    }
};