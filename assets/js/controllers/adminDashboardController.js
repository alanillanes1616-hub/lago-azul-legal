import { db } from '../core/supabase.js';
import { authService } from '../core/auth.js';
import { lawyerService } from '../services/lawyerService.js';
import { commissionService } from '../services/commissionService.js';
import { escapeHtml, normalizeBoliviaPhone, formatCurrencyBOB } from '../core/formatters.js';

let adminNameHeader = null;
let logoutBtn = null;
let adminLawyersBody = null;
let adminCasesBody = null;
let adminCommissionsBody = null;

let approvedLawyersStat = null;
let totalCasesStat = null;
let pendingCommissionStat = null;
let paidCommissionStat = null;

let lawyersCache = [];
let currentAdminProfile = null;

function bindDomElements() {
    adminNameHeader = document.getElementById('adminNameHeader');
    logoutBtn = document.getElementById('logoutBtn');
    adminLawyersBody = document.getElementById('adminLawyersBody');
    adminCasesBody = document.getElementById('adminCasesBody');
    adminCommissionsBody = document.getElementById('adminCommissionsBody');

    approvedLawyersStat = document.getElementById('approvedLawyersStat');
    totalCasesStat = document.getElementById('totalCasesStat');
    pendingCommissionStat = document.getElementById('pendingCommissionStat');
    paidCommissionStat = document.getElementById('paidCommissionStat');
}

function showPanelError(tbody, cols, err) {
    if (!tbody) return;
    const msg = err?.message || String(err);
    tbody.innerHTML = `<tr><td colspan="${cols}">Error al cargar: ${escapeHtml(msg)}</td></tr>`;
}

async function fetchAllLawyers() {
    const data = await lawyerService.getApplicationsForAdmin();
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
    if (approvedLawyersStat) {
        approvedLawyersStat.textContent = lawyers.filter((l) => l.status === 'approved' || l.status === 'published').length;
    }

    if (!adminLawyersBody) return;

    if (!lawyers.length) {
        adminLawyersBody.innerHTML = '<tr><td colspan="5">No hay abogados registrados.</td></tr>';
        return;
    }

    adminLawyersBody.innerHTML = lawyers.map((lawyer) => {
        const specs = Array.isArray(lawyer.specialties)
            ? lawyer.specialties.map((s) => escapeHtml(s)).join(', ')
            : escapeHtml(lawyer.specialties || '');
        return `
            <tr>
                <td><strong>${escapeHtml(lawyer.full_name || '-')}</strong><br><small>CI: ${escapeHtml(lawyer.ci || '-')}</small></td>
                <td>${escapeHtml(lawyer.city || '-')}<br><small>Mat: ${escapeHtml(lawyer.bar_registration || '-')}</small></td>
                <td>${specs}</td>
                <td><span class="badge badge-${escapeHtml(lawyer.status || '')}">${escapeHtml(lawyer.status || '')}</span></td>
                <td>
                    <select class="form-control lawyer-status-select" data-lawyer-id="${escapeHtml(lawyer.id)}">
                        <option value="pending" ${lawyer.status === 'pending' ? 'selected' : ''}>Pendiente</option>
                        <option value="observed" ${lawyer.status === 'observed' ? 'selected' : ''}>Observado</option>
                        <option value="approved" ${lawyer.status === 'approved' ? 'selected' : ''}>Aprobado</option>
                        <option value="published" ${lawyer.status === 'published' ? 'selected' : ''}>Publicado</option>
                        <option value="rejected" ${lawyer.status === 'rejected' ? 'selected' : ''}>Rechazado</option>
                        <option value="suspended" ${lawyer.status === 'suspended' ? 'selected' : ''}>Suspendido</option>
                    </select>
                </td>
            </tr>
        `;
    }).join('');
}

function renderCases(cases) {
    if (totalCasesStat) {
        totalCasesStat.textContent = cases.length;
    }

    if (!adminCasesBody) return;

    if (!cases.length) {
        adminCasesBody.innerHTML = '<tr><td colspan="6">No hay casos registrados.</td></tr>';
        return;
    }

    const approvedLawyers = lawyersCache.filter((l) => l.status === 'approved' || l.status === 'published');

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
                <td>${escapeHtml(item.specialty || '-')} &middot; ${escapeHtml(item.city || '-')}</td>
                <td>
                    <select class="form-control assign-lawyer-select" data-case-id="${escapeHtml(item.id)}">
                        ${optionsHtml}
                    </select>
                </td>
                <td><span class="badge badge-${escapeHtml(item.status || '')}">${escapeHtml(item.status || '')}</span></td>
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

    if (pendingCommissionStat) {
        pendingCommissionStat.textContent = formatCurrencyBOB(pendingSum);
    }
    if (paidCommissionStat) {
        paidCommissionStat.textContent = formatCurrencyBOB(paidSum);
    }

    if (!adminCommissionsBody) return;

    if (!commissions.length) {
        adminCommissionsBody.innerHTML = '<tr><td colspan="6">No hay comisiones registradas.</td></tr>';
        return;
    }

    adminCommissionsBody.innerHTML = commissions.map((row) => `
        <tr>
            <td>${escapeHtml(row.lawyers?.full_name || '-')}</td>
            <td>${escapeHtml(row.cases?.clients?.full_name || '-')}</td>
            <td>${formatCurrencyBOB(row.agreed_amount)} (${Number(row.commission_rate || 0)}%)</td>
            <td><strong>${formatCurrencyBOB(row.commission_amount)}</strong></td>
            <td><span class="badge badge-${escapeHtml(row.status || '')}">${row.status === 'paid' ? 'Pagada' : 'Pendiente'}</span></td>
            <td>
                ${row.status === 'pending'
                    ? `<button type="button" class="btn btn-outline mark-paid-btn" data-commission-id="${escapeHtml(row.id)}">Marcar pagada</button>`
                    : '-'}
            </td>
        </tr>
    `).join('');
}

async function refreshAll() {
    try {
        const lawyers = await fetchAllLawyers();
        renderLawyers(lawyers);
    } catch (err) {
        console.error('Error lawyers:', err);
        showPanelError(adminLawyersBody, 5, err);
    }

    try {
        const cases = await fetchAllCases();
        renderCases(cases);
    } catch (err) {
        console.error('Error cases:', err);
        showPanelError(adminCasesBody, 6, err);
    }

    try {
        const commissions = await fetchAllCommissions();
        renderCommissions(commissions);
    } catch (err) {
        console.error('Error commissions:', err);
        showPanelError(adminCommissionsBody, 6, err);
    }
}

function bindEvents() {
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => authService.signOut());
    }

    if (adminLawyersBody) {
        adminLawyersBody.addEventListener('change', async (e) => {
            const select = e.target.closest('.lawyer-status-select');
            if (!select) return;
            try {
                await lawyerService.reviewApplication({
                    targetLawyerId: select.dataset.lawyerId,
                    nextStatus: select.value,
                    adminId: currentAdminProfile?.id || null
                });
            } catch (err) {
                alert('Error al actualizar estado: ' + (err?.message || err));
            }
            await refreshAll();
        });
    }

    if (adminCasesBody) {
        adminCasesBody.addEventListener('change', async (e) => {
            const select = e.target.closest('.assign-lawyer-select');
            if (!select) return;
            const { error } = await db.from('cases').update({ lawyer_id: select.value || null }).eq('id', select.dataset.caseId);
            if (error) alert('Error al asignar abogado: ' + error.message);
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

            try {
                await commissionService.createCommission({
                    caseId: btn.dataset.caseId,
                    lawyerId,
                    agreedAmount,
                    commissionRate
                });
            } catch (err) {
                alert('Error al crear comisión: ' + (err?.message || err));
                return;
            }
            await db.from('cases').update({ status: 'closed' }).eq('id', btn.dataset.caseId);
            await refreshAll();
        });
    }

    if (adminCommissionsBody) {
        adminCommissionsBody.addEventListener('click', async (e) => {
            const btn = e.target.closest('.mark-paid-btn');
            if (!btn) return;
            const { error } = await db.from('commissions').update({ status: 'paid' }).eq('id', btn.dataset.commissionId);
            if (error) alert('Error al marcar pagada: ' + error.message);
            await refreshAll();
        });
    }
}

async function init() {
    bindDomElements();
    bindEvents();

    try {
        const profile = await authService.requireRole('admin');
        if (!profile) return;
        currentAdminProfile = profile;

        if (adminNameHeader) {
            adminNameHeader.textContent = profile.full_name || 'Administrador';
        }
        await refreshAll();
    } catch (err) {
        console.error('Error init admin:', err);
        document.body.innerHTML = `<main style="padding:2rem;font-family:sans-serif;"><h2>Error de sesión o perfil</h2><p>${escapeHtml(err?.message || String(err))}</p><a href="../login.html">Volver al login</a></main>`;
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
