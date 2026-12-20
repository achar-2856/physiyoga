import { supabase } from '../supabase';

export const DEFAULT_CLINIC_SETTINGS = {
    id: 1,
    clinic_name: 'Physiyoga',
    clinic_address: 'No 9, First Floor, Bharath Housing Society, 60 Feet Road, Thurahalli Rd, Near Gubbalala Lake, Bengaluru, Karnataka 560061',
    clinic_phone: '+91 9606044310',
    clinic_email: 'dr.swetha@physiyoga.in',
    gstin: '29PXXPS1750Q1ZS',
    default_cgst: 9,
    default_sgst: 9,
    invoice_prefix: 'PY',
    next_invoice_seq: 1,
    google_review_url: 'https://maps.app.goo.gl/v1qCJ7T96vE6aKoh6',
    clinicians: ['Dr. Swetha R. M. (PT)'],
    rate_card: [
        { therapy: 'Musculoskeletal Physiotherapy', fee: 1000 },
        { therapy: 'Orthopedic Therapy', fee: 1000 },
        { therapy: 'Spine Rehabilitation', fee: 1200 },
        { therapy: 'Therapeutic Yoga Session', fee: 1000 },
        { therapy: 'Dry Needling Treatment', fee: 1200 },
        { therapy: 'Physiyoga', fee: 1000 }
    ],
    whatsapp_templates: {
        reminder: 'Hi {name}, friendly reminder for your Physiyoga session on {date} at {time} with {clinician}. Location: No 9, Bharath Housing Society, Thurahalli Rd, Bengaluru. See you soon!',
        consent: 'Hi {name}, ahead of your visit to Physiyoga Clinic, please complete your digital intake & consent form here: {link}',
        portal: 'Hi {name}, you can track your recovery progress, personalized home exercises, and session receipts anytime on your Physiyoga Patient Portal: {link}',
        payment: 'Hi {name}, this is a gentle reminder from Physiyoga Clinic regarding your pending balance of ₹{balance}. You may settle via UPI or at the clinic. Thank you!',
        review: 'Hi {name}, we hope you are feeling stronger and moving pain-free! If you had a great experience at Physiyoga Clinic, we would truly appreciate a quick Google review: {link}'
    }
};

export function formatBillNumber(prefix = 'PY', seq = 1) {
    const year = new Date().getFullYear();
    const padded = String(Math.max(1, Number(seq) || 1)).padStart(4, '0');
    return `${(prefix || 'PY').trim().toUpperCase()}-${year}-${padded}`;
}

export async function fetchClinicSettings() {
    try {
        if (!supabase) return { ...DEFAULT_CLINIC_SETTINGS };
        const { data, error } = await supabase
            .from('clinic_settings')
            .select('*')
            .eq('id', 1)
            .maybeSingle();

        if (error || !data) return { ...DEFAULT_CLINIC_SETTINGS };

        return {
            ...DEFAULT_CLINIC_SETTINGS,
            ...data,
            clinicians: Array.isArray(data.clinicians) && data.clinicians.length > 0
                ? data.clinicians
                : DEFAULT_CLINIC_SETTINGS.clinicians,
            rate_card: Array.isArray(data.rate_card) && data.rate_card.length > 0
                ? data.rate_card
                : DEFAULT_CLINIC_SETTINGS.rate_card,
            whatsapp_templates: {
                ...DEFAULT_CLINIC_SETTINGS.whatsapp_templates,
                ...(data.whatsapp_templates || {})
            }
        };
    } catch {
        return { ...DEFAULT_CLINIC_SETTINGS };
    }
}

export async function saveClinicSettings(settings) {
    const payload = {
        id: 1,
        updated_at: new Date().toISOString(),
        clinic_name: settings.clinic_name || DEFAULT_CLINIC_SETTINGS.clinic_name,
        clinic_address: settings.clinic_address || DEFAULT_CLINIC_SETTINGS.clinic_address,
        clinic_phone: settings.clinic_phone || DEFAULT_CLINIC_SETTINGS.clinic_phone,
        clinic_email: settings.clinic_email || DEFAULT_CLINIC_SETTINGS.clinic_email,
        gstin: settings.gstin || DEFAULT_CLINIC_SETTINGS.gstin,
        default_cgst: Number(settings.default_cgst ?? 9),
        default_sgst: Number(settings.default_sgst ?? 9),
        invoice_prefix: (settings.invoice_prefix || 'PY').trim().toUpperCase(),
        next_invoice_seq: Math.max(1, parseInt(settings.next_invoice_seq, 10) || 1),
        google_review_url: settings.google_review_url || DEFAULT_CLINIC_SETTINGS.google_review_url,
        clinicians: Array.isArray(settings.clinicians) && settings.clinicians.length > 0
            ? settings.clinicians
            : DEFAULT_CLINIC_SETTINGS.clinicians,
        rate_card: Array.isArray(settings.rate_card) ? settings.rate_card : DEFAULT_CLINIC_SETTINGS.rate_card,
        whatsapp_templates: {
            ...DEFAULT_CLINIC_SETTINGS.whatsapp_templates,
            ...(settings.whatsapp_templates || {})
        }
    };

    if (!supabase) return { data: payload, error: new Error('Supabase client not configured') };

    const { data, error } = await supabase
        .from('clinic_settings')
        .upsert([payload], { onConflict: 'id' })
        .select()
        .single();

    return { data: data || payload, error };
}

export async function incrementInvoiceSequence(currentSeq) {
    const nextSeq = Math.max(1, parseInt(currentSeq, 10) || 1) + 1;
    if (!supabase) return nextSeq;
    await supabase
        .from('clinic_settings')
        .update({ next_invoice_seq: nextSeq, updated_at: new Date().toISOString() })
        .eq('id', 1);
    return nextSeq;
}

