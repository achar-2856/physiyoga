import { DEFAULT_CLINIC_SETTINGS } from './clinicSettings';

export function normalizeIndianPhone(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.length === 10) return '91' + digits;
    if (digits.length === 11 && digits.startsWith('0')) return '91' + digits.slice(1);
    return digits;
}

export function renderTemplate(template, vars = {}) {
    let out = String(template || '');
    Object.entries(vars).forEach(([k, v]) => {
        out = out.replaceAll(`{${k}}`, v == null ? '' : String(v));
    });
    return out;
}

export function openWhatsApp(phone, message) {
    const normalized = normalizeIndianPhone(phone);
    if (!normalized) {
        alert('No valid mobile number registered for this patient.');
        return false;
    }
    const url = `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    return true;
}

export function sendAppointmentReminder({ phone, name, date, time, clinician, templates }) {
    const tpl = templates?.reminder || DEFAULT_CLINIC_SETTINGS.whatsapp_templates.reminder;
    const msg = renderTemplate(tpl, {
        name: name || 'there',
        date: date || 'your upcoming date',
        time: time || 'scheduled time',
        clinician: clinician || 'Dr. Swetha R. M. (PT)'
    });
    return openWhatsApp(phone, msg);
}

export function sendConsentLink({ phone, name, templates }) {
    const tpl = templates?.consent || DEFAULT_CLINIC_SETTINGS.whatsapp_templates.consent;
    const link = `${window.location.origin}/dashboard/consent`;
    const msg = renderTemplate(tpl, { name: name || 'there', link });
    return openWhatsApp(phone, msg);
}

export function sendPortalLink({ phone, name, templates }) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) {
        alert('Cannot share Patient Portal: mobile number is not registered.');
        return false;
    }
    const tpl = templates?.portal || DEFAULT_CLINIC_SETTINGS.whatsapp_templates.portal;
    const link = `${window.location.origin}/dashboard/patient/${encodeURIComponent(phone.trim())}`;
    const msg = renderTemplate(tpl, { name: name || 'there', link });
    return openWhatsApp(phone, msg);
}

export function sendPaymentReminder({ phone, name, balance, templates }) {
    const tpl = templates?.payment || DEFAULT_CLINIC_SETTINGS.whatsapp_templates.payment;
    const formatted = Number(balance || 0).toLocaleString('en-IN');
    const msg = renderTemplate(tpl, { name: name || 'there', balance: formatted });
    return openWhatsApp(phone, msg);
}

export function sendReviewRequest({ phone, name, reviewUrl, templates }) {
    const tpl = templates?.review || DEFAULT_CLINIC_SETTINGS.whatsapp_templates.review;
    const link = reviewUrl || DEFAULT_CLINIC_SETTINGS.google_review_url;
    const msg = renderTemplate(tpl, { name: name || 'there', link });
    return openWhatsApp(phone, msg);
}

