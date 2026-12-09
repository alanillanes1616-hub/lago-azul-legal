import { lawyerService } from '../services/lawyerService.js';
import { caseService } from '../services/caseService.js';
import { escapeHtml } from '../core/formatters.js';

const lawyersGrid = document.getElementById('lawyersGrid');
const resultsCount = document.getElementById('resultsCount');
const filterForm = document.getElementById('filterForm');
const filterSpecialty = document.getElementById('filterSpecialty');
const filterCity = document.getElementById('filterCity');

const caseModal = document.getElementById('caseModal');
const modalTitle = document.getElementById('modalTitle');
const modalAlert = document.getElementById('modalAlert');
const closeModalBtn = document.getElementById('closeModalBtn');
const openGeneralCaseBtn = document.getElementById('openGeneralCaseBtn');
const caseForm = document.getElementById('caseForm');
const selectedLawyerId = document.getElementById('selectedLawyerId');
const submitCaseBtn = document.getElementById('submitCaseBtn');

function renderLawyers(lawyers) {
    resultsCount.textContent = `${lawyers.length} especialistas`;

    if (!lawyers.length) {
        lawyersGrid.innerHTML = '<p class="lawyer-meta">No se encontraron abogados con esos filtros.</p>';
        return;
    }

    lawyersGrid.innerHTML = lawyers.map((lawyer) => {
        const safeId = escapeHtml(lawyer.id);
        const safeName = escapeHtml(lawyer.full_name);
        const safeCity = escapeHtml(lawyer.city);
        const safeYears = Number(lawyer.years_experience) || 0;
        const safeRating = Number(lawyer.rating || 5).toFixed(1);
        const safeBio = escapeHtml(lawyer.bio || 'Especialista disponible para asesoría y patrocinio legal.');
        const specialties = Array.isArray(lawyer.specialties) ? lawyer.specialties : [];

        return `
            <article class="lawyer-card">
                <div>
                    <div class="lawyer-card-header">
                        <div>
                            <h3 class="lawyer-name">${safeName}</h3>
                            <p class="lawyer-meta">${safeCity} &middot; ${safeYears} años exp.</p>
                        </div>
                        <span class="rating-badge">${safeRating}</span>
                    </div>
                    <div class="tags-list">
                        ${specialties.map((spec) => `<span class="tag">${escapeHtml(spec)}</span>`).join('')}
                    </div>
                    <p class="lawyer-bio">${safeBio}</p>
                </div>
                <div class="card-actions">
                    <a href="./lawyer.html?id=${encodeURIComponent(lawyer.id)}" class="btn btn-outline">Ver perfil</a>
                    <button type="button" class="btn btn-primary" data-consult-id="${safeId}" data-consult-name="${safeName}">Consultar</button>
                </div>
            </article>
        `;
    }).join('');
}

async function loadLawyers() {
    try {
        const lawyers = await lawyerService.getApprovedLawyers({
            city: filterCity.value,
            specialty: filterSpecialty.value
        });
        renderLawyers(lawyers);
    } catch (error) {
        resultsCount.textContent = 'Error de conexión';
        lawyersGrid.innerHTML = '<p class="lawyer-meta">No se pudo cargar el directorio en este momento.</p>';
    }
}

function openModal(lawyerId = '', lawyerName = '') {
    selectedLawyerId.value = lawyerId;
    modalTitle.textContent = lawyerName ? `Consultar con ${lawyerName}` : 'Enviar caso para asignación';
    modalAlert.className = 'alert';
    modalAlert.textContent = '';
    caseForm.reset();
    selectedLawyerId.value = lawyerId;
    caseModal.classList.add('active');
}

function closeModal() {
    caseModal.classList.remove('active');
}

filterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadLawyers();
});

lawyersGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-consult-id]');
    if (!btn) return;
    openModal(btn.dataset.consultId, btn.dataset.consultName);
});

openGeneralCaseBtn.addEventListener('click', () => openModal());
closeModalBtn.addEventListener('click', closeModal);
caseModal.addEventListener('click', (e) => {
    if (e.target === caseModal) closeModal();
});

caseForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    submitCaseBtn.disabled = true;
    submitCaseBtn.textContent = 'Enviando...';

    try {
        await caseService.submitCase({
            fullName: document.getElementById('clientName').value,
            ci: document.getElementById('clientCi').value,
            whatsapp: document.getElementById('clientWhatsapp').value,
            lawyerId: selectedLawyerId.value || null,
            specialty: document.getElementById('caseSpecialty').value,
            city: document.getElementById('caseCity').value,
            description: document.getElementById('caseDescription').value
        });

        modalAlert.className = 'alert alert-success';
        modalAlert.textContent = 'Solicitud registrada correctamente. Un especialista se contactará por WhatsApp.';
        caseForm.reset();
    } catch (error) {
        modalAlert.className = 'alert alert-error';
        modalAlert.textContent = 'No se pudo registrar la solicitud. Verifica tus datos e intenta nuevamente.';
    } finally {
        submitCaseBtn.disabled = false;
        submitCaseBtn.textContent = 'Enviar solicitud';
    }
});

loadLawyers();

