import { authService } from '../core/auth.js';
import { caseService } from '../services/caseService.js';
import { commissionService } from '../services/commissionService.js';
import { escapeHtml, normalizeBoliviaPhone, formatCurrencyBOB } from '../core/formatters.js';

const lawyerNameHeader = document.getElementById('lawyerNameHeader');
const logoutBtn = document.getElementById('logoutBtn');
const casesTableBody = document.getElementById('casesTableBody');
const commissionsTableBody = document.getElementById('commissionsTableBody');
const totalCasesStat = document.getElementById('totalCasesStat');
const closedCasesStat = document.getElementById('closedCasesStat');
const totalCommissionStat = document.getElementById('totalCommissionStat');

const STATUS_LABELS = {
    new: 'Nuevo',
    contacted: 'En contacto',
    quoted: 'Cotizado',
    closed: 'Cerrado',
    discarded: 'Descartado'
};

function renderCases(cases) {
    totalCasesStat.textContent = cases.length;
    closedCasesStat.textContent = cases.filter((c) => c.status === 'closed').length;

    if (!cases.length) {
        casesTableBody.innerHTML = '<tr><td colspan="6">No tienes casos asignados por el momento.</td></tr>';
        return;
    }

    casesTableBody.innerHTML = cases.map((item) => {
        const phone = normalizeBoliviaPhone(item.clients?.whatsapp || '');
        const clientName = item.clients?.full_name || 'Cliente';
        const clientCi = item.clients?.ci || '';
        const safeName = escapeHtml(clientName);
        const safeCi = escapeHtml(clientCi);
        const safeSpecialty = escapeHtml(item.specialty);
        const safeCity = escapeHtml(item.city);
        const safeDescription = escapeHtml(item.description);
        const safeStatus = escapeHtml(item.status);
        const whatsappText = encodeURIComponent(`Hola ${clientName}, le escribo de Lago Azul Legal respecto a su consulta de ${item.specialty}.`);

        return `
            <tr>
                <td>
                    <strong>${safeName}</strong><br>
                    <small>CI: ${safeCi}</small>
                </td>
                <td>
                    ${phone ? `<a href="https://wa.me/${phone}?text=${whatsappText}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">WhatsApp</a>` : '-'}
                </td>
                <td>${safeSpecialty} &middot; ${safeCity}</td>
                <td>${safeDescription}</td>
                <td><span class="badge badge-${safeStatus}">${STATUS_LABELS[item.status] || safeStatus}</span></td>
                <td>
                    <select class="form-control case-status-select" data-case-id="${escapeHtml(item.id)}">
                        <option value="new" ${item.status === 'new' ? 'selected' : ''}>Nuevo</option>
                        <option value="contacted" ${item.status === 'contacted' ? 'selected' : ''}>En contacto</option>
                        <option value="quoted" ${item.status === 'quoted' ? 'selected' : ''}>Cotizado</option>
                        <option value="closed" ${item.status === 'closed' ? 'selected' : ''}>Cerrado</option>
                        <option value="discarded" ${item.status === 'discarded' ? 'selected' : ''}>Descartado</option>
                    </select>
                </td>
            </tr>
        `;
    }).join('');
}

function renderCommissions(commissions) {
    const sum = commissions.reduce((acc, row) => acc + Number(row.commission_amount || 0), 0);
    totalCommissionStat.textContent = formatCurrencyBOB(sum);

    if (!commissions.length) {
        commissionsTableBody.innerHTML = '<tr><td colspan="5">Aún no hay comisiones registradas.</td></tr>';
        return;
    }

    commissionsTableBody.innerHTML = commissions.map((row) => `
        <tr>
            <td>${escapeHtml(row.cases?.clients?.full_name || '-')}</td>
            <td>${escapeHtml(row.cases?.specialty || '-')}</td>
            <td>${formatCurrencyBOB(row.agreed_amount)} (${Number(row.commission_rate)}%)</td>
            <td><strong>${formatCurrencyBOB(row.commission_amount)}</strong></td>
            <td><span class="badge badge-${escapeHtml(row.status)}">${row.status === 'paid' ? 'Pagada' : 'Pendiente'}</span></td>
        </tr>
    `).join('');
}

async function init() {
    const profile = await authService.requireRole('lawyer');
    if (!profile) return;

    lawyerNameHeader.textContent = profile.full_name;

    const [cases, commissions] = await Promise.all([
        caseService.getLawyerCases(profile.id),
        commissionService.getLawyerCommissions(profile.id)
    ]);

    renderCases(cases);
    renderCommissions(commissions);

    casesTableBody.addEventListener('change', async (e) => {
        const select = e.target.closest('.case-status-select');
        if (!select) return;
        await caseService.updateCaseStatus(select.dataset.caseId, select.value);
        const updatedCases = await caseService.getLawyerCases(profile.id);
        renderCases(updatedCases);
    });
}

logoutBtn.addEventListener('click', () => authService.signOut());
init();
