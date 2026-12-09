import { db } from '../core/supabase.js';

export const caseService = {
    async submitCase({ fullName, ci, whatsapp, lawyerId, specialty, city, description }) {
        const cleanPhone = whatsapp.replace(/\D/g, '');
        const formattedPhone = cleanPhone.startsWith('591') ? cleanPhone : `591${cleanPhone}`;

        const { data: client, error: clientError } = await db
            .from('clients')
            .upsert(
                { full_name: fullName.trim(), ci: ci.trim(), whatsapp: formattedPhone },
                { onConflict: 'ci' }
            )
            .select('id')
            .single();

        if (clientError) throw clientError;

        const { data: createdCase, error: caseError } = await db
            .from('cases')
            .insert({
                client_id: client.id,
                lawyer_id: lawyerId || null,
                specialty,
                city,
                description: description.trim()
            })
            .select('id')
            .single();

        if (caseError) throw caseError;
        return createdCase;
    },

    async getLawyerCases(lawyerId) {
        const { data, error } = await db
            .from('cases')
            .select('id, specialty, city, description, status, created_at, clients(full_name, ci, whatsapp)')
            .eq('lawyer_id', lawyerId)
            .order('created_at', { ascending: false });

        if (error) throw error;
        return data;
    },

    async updateCaseStatus(caseId, status) {
        const { data, error } = await db
            .from('cases')
            .update({ status, updated_at: new Date().toISOString() })
            .eq('id', caseId)
            .select()
            .single();

        if (error) throw error;
        return data;
    }
};