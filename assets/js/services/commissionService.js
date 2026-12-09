import { db } from '../core/supabase.js';

export const commissionService = {
    async createCommission({ caseId, lawyerId, agreedAmount, commissionRate }) {
        const { data, error } = await db
            .from('commissions')
            .insert({
                case_id: caseId,
                lawyer_id: lawyerId,
                agreed_amount: agreedAmount,
                commission_rate: commissionRate
            })
            .select()
            .single();

        if (error) throw error;
        return data;
    },

    async getLawyerCommissions(lawyerId) {
        const { data, error } = await db
            .from('commissions')
            .select('id, agreed_amount, commission_rate, commission_amount, status, closed_at, cases(specialty, clients(full_name))')
            .eq('lawyer_id', lawyerId)
            .order('closed_at', { ascending: false });

        if (error) throw error;
        return data;
    }
};
