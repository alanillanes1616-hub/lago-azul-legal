export function escapeHtml(value = '') {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

export function normalizeBoliviaPhone(rawPhone = '') {
    const digits = String(rawPhone).replace(/\D/g, '');
    if (!digits) return '';
    return digits.startsWith('591') ? digits : `591${digits}`;
}

export function formatCurrencyBOB(amount = 0) {
    const numeric = Number(amount);
    const safeValue = Number.isFinite(numeric) ? numeric : 0;
    return `Bs. ${safeValue.toFixed(2)}`;
}