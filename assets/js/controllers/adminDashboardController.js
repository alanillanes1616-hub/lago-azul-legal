import { db } from '../core/supabase.js';
import { authService } from '../core/auth.js';
import { escapeHtml, normalizeBoliviaPhone, formatCurrencyBOB } from '../core/formatters.js';

const adminNameHeader = document.getElementById('adminNameHeader');
const logoutBtn = document.getElementById('logoutBtn');
const adminLawyersBody = document.getElementById('adminLawyersBody');
const adminCasesBody = document.getElementById('adminCasesBody');
const adminCommissionsBody = document.getElementById('adminCommissionsBody');

const approvedLawyersStat = document.getElementById('approvedLawyersStat');
const totalCasesStat = document.getElementById('totalCasesStat');
const pendingCommissionStat = document.getElementById('pendingCommissionStat');
const paidCommissionStat = document.getElementById('paidCommissionStat');

let lawyersCache = [];

async function fetchAllLawyers() {
    const { data, error } = await db
        .from('lawyers')
        .select('id, full_name, ci, city, bar_registration, specialties, status')
        .order('created_at', { ascending: false });
    if (error) throw error;
    lawyersCache = data || [];
    return lawyersCache;
}

async function fetchAllCases() {
    const { data, error } = await db
        .from('cases')
        .select('id, specialty, city, description, status, lawyer_id, clients(full_name, ci, whatsapp), lawyers(full_name)')
        .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
}

async function fetchAllCommissions() {
    const { data, error } = await db
        .from('commissions')
        .select('id, agreed_amount, commission_rate, commission_amount, status, lawyers(full_name), cases(clients(full_name))')
        .order('closed_at', { ascending: false });
    if (error) throw error;
    return data || [];
}

function renderLawyers(lawyers) {
    approvedLawyersStat.textContent = lawyers.filter((l) => l.status === 'approved').length;

    if (!lawyers.length) {
        adminLawyersBody.innerHTML = '<tr><td colspan="5">No hay abogados registrados.</td></tr>';
        return;
    }

    adminLawyersBody.innerHTML = lawyers.map((lawyer) => {
        const specs = Array.isArray(lawyer.specialties) ? lawyer.specialties.map((s) => escapeHtml(s)).join(', ') : '';
        return `
            <tr>
                <td><strong>${escapeHtml(lawyer.full_name)}</strong><br><small>CI: ${escapeHtml(lawyer.ci)}</small></td>
                <td>${escapeHtml(lawyer.city)}<br><small>Mat: ${escapeHtml(lawyer.bar_registration)}</small></td>
                <td>${specs}</td>
                <td><span class="badge badge-${escapeHtml(lawyer.status)}">${escapeHtml(lawyer.status)}</span></td>
                <td>
                    <select class="form-control lawyer-status-select" data-lawyer-id="${escapeHtml(lawyer.id)}">
                        <option value="pending" ${lawyer.status === 'pending' ? 'selected' : ''}>Pendiente</option>
                        <option value="approved" ${lawyer.status === 'approved' ? 'selected' : ''}>Aprobado</option>
                        <option value="suspended" ${lawyer.status === 'suspended' ? 'selected' : ''}>Suspendido</option>
                    </select>
                </td>
            </tr>
        `;
    }).join('');
}

function renderCases(cases) {
    totalCasesStat.textContent = cases.length;

    if (!cases.length) {
        adminCasesBody.innerHTML = '<tr><td colspan="6">No hay casos registrados.</td></tr>';
        return;
    }

    const approvedLawyers = lawyersCache.filter((l) => l.status === 'approved');

    adminCasesBody.innerHTML = cases.map((item) => {
        const phone = normalizeBoliviaPhone(item.clients?.whatsapp || '');
        const optionsHtml = [
            '<option value="">Sin asignar</option>',
            ...approvedLawyers.map((l) => `<option value="${escapeHtml(l.id)}" ${item.lawyer_id === l.id ? 'selected' : ''}>${escapeHtml(l.full_name)}</option>`)
        ].join('');

        return `
            <tr>
                <td><strong>${escapeHtml(item.clients?.full_name || '-')}</strong><br><small>CI: ${escapeHtml(item.clients?.ci || '-')}</small></td>
                <td>${phone ? `<a href="https://wa.me/${phone}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">WhatsApp</a>` : '-'}</td>
                <td>${escapeHtml(item.specialty)} &middot; ${escapeHtml(item.city)}</td>
                <td>
                    <select class="form-control assign-lawyer-select" data-case-id="${escapeHtml(item.id)}">
                        ${optionsHtml}
                    </select>
                </td>
                <td><span class="badge badge-${escapeHtml(item.status)}">${escapeHtml(item.status)}</span></td>
                <td>
                    <button type="button" class="btn btn-primary add-commission-btn" data-case-id="${escapeHtml(item.id)}" data-lawyer-id="${escapeHtml(item.lawyer_id || '')}">+ Comisión</button>
                </td>
            </tr>
        `;
    }).join('');
}

function renderCommissions(commissions) {
    const pendingSum = commissions
        .filter((c) => c.status === 'pending')
        .reduce((acc, c) => acc + Number(c.commission_amount || 0), 0);

    const paidSum = commissions
        .filter((c) => c.status === 'paid')
        .reduce((acc, c) => acc + Number(c.commission_amount || 0), 0);

    pendingCommissionStat.textContent = formatCurrencyBOB(pendingSum);
    paidCommissionStat.textContent = formatCurrencyBOB(paidSum);

    if (!commissions.length) {
        adminCommissionsBody.innerHTML = '<tr><td colspan="6">No hay comisiones registradas.</td></tr>';
        return;
    }

    adminCommissionsBody.innerHTML = commissions.map((row) => `
        <tr>
            <td>${escapeHtml(row.lawyers?.full_name || '-')}</td>
            <td>${escapeHtml(row.cases?.clients?.full_name || '-')}</td>
            <td>${formatCurrencyBOB(row.agreed_amount)} (${Number(row.commission_rate)}%)</td>
            <td><strong>${formatCurrencyBOB(row.commission_amount)}</strong></td>
            <td><span class="badge badge-${escapeHtml(row.status)}">${row.status === 'paid' ? 'Pagada' : 'Pendiente'}</span></td>
            <td>
                ${row.status === 'pending'
                    ? `<button type="button" class="btn btn-outline mark-paid-btn" data-commission-id="${escapeHtml(row.id)}">Marcar pagada</button>`
                    : '-'}
            </td>
        </tr>
    `).join('');
}

async function refreshAll() {
    const [lawyers, cases, commissions] = await Promise.all([
        fetchAllLawyers(),
        fetchAllCases(),
        fetchAllCommissions()
    ]);
    renderLawyers(lawyers);
    renderCases(cases);
    renderCommissions(commissions);
}

async function init() {
    const profile = await authService.requireRole('admin');
    if (!profile) return;

    adminNameHeader.textContent = profile.full_name;
    await refreshAll();

    adminLawyersBody.addEventListener('change', async (e) => {
        const select = e.target.closest('.lawyer-status-select');
        if (!select) return;
        await db.from('lawyers').update({ status: select.value }).eq('id', select.dataset.lawyerId);
        await refreshAll();
    });

    adminCasesBody.addEventListener('change', async (e) => {
        const select = e.target.closest('.assign-lawyer-select');
        if (!select) return;
        await db.from('cases').update({ lawyer_id: select.value || null }).eq('id', select.dataset.caseId);
        await refreshAll();
    });

    adminCasesBody.addEventListener('click', async (e) => {
        const btn = e.target.closest('.add-commission-btn');
        if (!btn) return;
        const lawyerId = btn.dataset.lawyerId;
        if (!lawyerId) {
            alert('Asigna primero un abogado al caso.');
            return;
        }
        const agreedInput = prompt('Monto acordado del servicio (Bs.):');
        const rateInput = prompt('Porcentaje de comisión (%):', '15');
        const agreedAmount = parseFloat(agreedInput);
        const commissionRate = parseFloat(rateInput);
        if (Number.isNaN(agreedAmount) || Number.isNaN(commissionRate)) return;

        await db.from('commissions').insert({
            case_id: btn.dataset.caseId,
            lawyer_id: lawyerId,
            agreed_amount: agreedAmount,
            commission_rate: commissionRate
        });
        await db.from('cases').update({ status: 'closed' }).eq('id', btn.dataset.caseId);
        await refreshAll();
    });

    adminCommissionsBody.addEventListener('click', async (e) => {
        const btn = e.target.closest('.mark-paid-btn');
        if (!btn) return;
        await db.from('commissions').update({ status: 'paid' }).eq('id', btn.dataset.commissionId);
        await refreshAll();
    });
}

logoutBtn.addEventListener('click', () => authService.signOut());
init();
