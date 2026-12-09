import { db } from '../core/supabase.js';
import { normalizeBoliviaPhone } from '../core/formatters.js';

export const lawyerService = {
    async getApprovedLawyers({ city = '', specialty = '' } = {}) {
        let query = db
            .from('lawyers')
            .select('id, full_name, specialties, city, years_experience, bio, consultation_mode, rating, status')
            .in('status', ['approved', 'published'])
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
            .select('id, full_name, specialties, city, years_experience, bar_registration, bio, consultation_mode, rating, status')
            .eq('id', id)
            .in('status', ['approved', 'published'])
            .single();

        if (error) throw error;
        return data;
    },

    async getMyApplication(userId) {
        const { data, error } = await db
            .from('lawyers')
            .select('*')
            .eq('id', userId)
            .single();

        if (error) throw error;
        return data;
    },

    async submitApplication(userId, payload) {
        const record = {
            id: userId,
            full_name: payload.fullName.trim(),
            ci: payload.ci.trim(),
            whatsapp: normalizeBoliviaPhone(payload.whatsapp),
            email: payload.email.trim().toLowerCase(),
            specialties: payload.specialties || [],
            city: payload.city,
            years_experience: Number(payload.yearsExperience || 0),
            bar_registration: payload.barRegistration.trim(),
            bio: (payload.bio || '').trim(),
            consultation_mode: payload.consultationMode || 'Ambas',
            status: payload.status || 'pending',
            application_data: payload.applicationData || {}
        };

        const { data, error } = await db
            .from('lawyers')
            .upsert(record, { onConflict: 'id' })
            .select()
            .single();

        if (error) throw error;
        return data;
    },

    async getApplicationsForAdmin() {
        const { data, error } = await db
            .from('lawyers')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw error;
        return data;
    },

    async reviewApplication({ targetLawyerId, nextStatus, reviewNotes = '', adminId }) {
        const { data, error } = await db
            .from('lawyers')
            .update({
                status: nextStatus,
                review_notes: reviewNotes,
                reviewed_at: new Date().toISOString(),
                reviewed_by: adminId || null
            })
            .eq('id', targetLawyerId)
            .select()
            .single();

        if (error) throw error;

        await db.from('audit_logs').insert({
            actor_id: adminId || null,
            target_lawyer_id: targetLawyerId,
            action: `application_status_${nextStatus}`,
            details: { review_notes: reviewNotes }
        });

        return data;
    },

    async getMessages(lawyerId) {
        const { data, error } = await db
            .from('admin_messages')
            .select('*')
            .eq('lawyer_id', lawyerId)
            .order('created_at', { ascending: true });

        if (error) throw error;
        return data;
    },

    async sendMessage({ lawyerId, senderRole, body }) {
        const { data, error } = await db
            .from('admin_messages')
            .insert({
                lawyer_id: lawyerId,
                sender_role: senderRole,
                body: body.trim()
            })
            .select()
            .single();

        if (error) throw error;
        return data;
    }
};
