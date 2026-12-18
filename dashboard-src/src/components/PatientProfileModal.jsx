import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabase';
import { fetchClinicSettings } from '../utils/clinicSettings';
import {
    sendConsentLink,
    sendPortalLink,
    sendPaymentReminder,
    sendReviewRequest
} from '../utils/whatsapp';

const STATUS_OPTIONS = ['Active', 'Maintenance', 'Discharged', 'Lead'];
const REFERRAL_OPTIONS = [
    'Walk-in / Direct',
    'Orthopaedic Doctor Referral',
    'Google Maps / Search',
    'Website Contact Form',
    'Instagram / Social Media',
    'Word of Mouth / Patient Referral',
    'Digital Consent Intake',
    'Other'
];

export default function PatientProfileModal({ patientName, onClose, onDataUpdated }) {
    const [activeTab, setActiveTab] = useState('overview');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [settings, setSettings] = useState(null);

    // Loaded patient records
    const [patient, setPatient] = useState(null);
    const [intake, setIntake] = useState(null);
    const [soapNotes, setSoapNotes] = useState([]);
    const [hepPlans, setHepPlans] = useState([]);
    const [sessions, setSessions] = useState([]);
    const [invoices, setInvoices] = useState([]);

    // Editable overview state
    const [formStatus, setFormStatus] = useState('Active');
    const [formReferral, setFormReferral] = useState('Walk-in / Direct');
    const [formClinician, setFormClinician] = useState('Dr. Swetha R. M. (PT)');
    const [formPhone, setFormPhone] = useState('');
    const [formEmail, setFormEmail] = useState('');
    const [formPlanned, setFormPlanned] = useState(10);
    const [formDiagnosis, setFormDiagnosis] = useState('');
    const [formNotes, setFormNotes] = useState('');

    // New HEP exercise state
    const [hepName, setHepName] = useState('');
    const [hepDosage, setHepDosage] = useState('');
    const [hepInstructions, setHepInstructions] = useState('');
    const [hepVideoUrl, setHepVideoUrl] = useState('');

    // Quick SOAP note state
    const [soapDate, setSoapDate] = useState(new Date().toISOString().split('T')[0]);
    const [soapPain, setSoapPain] = useState('');
    const [soapS, setSoapS] = useState('');
    const [soapO, setSoapO] = useState('');
    const [soapA, setSoapA] = useState('');
    const [soapP, setSoapP] = useState('');

    const loadPatient360 = useCallback(async () => {
        if (!patientName) return;
        setLoading(true);
        try {
            const cfg = await fetchClinicSettings();
            setSettings(cfg);

            if (!supabase) {
                setLoading(false);
                return;
            }

            const [
                { data: pData },
                { data: sData },
                { data: soapData },
                { data: hepData },
                { data: invData }
            ] = await Promise.all([
                supabase.from('billing_patients').select('*').eq('patient_name', patientName).maybeSingle(),
                supabase.from('patient_sessions').select('*').eq('patient_name', patientName).order('session_date', { ascending: false }),
                supabase.from('clinical_soap_notes').select('*').eq('patient_name', patientName).order('session_date', { ascending: false }),
                supabase.from('patient_hep_plans').select('*').eq('patient_name', patientName).order('created_at', { ascending: false }),
                supabase.from('clinic_invoices').select('*').eq('patient_name', patientName).order('invoice_date', { ascending: false })
            ]);

            setPatient(pData || null);
            setSessions(sData || []);
            setSoapNotes(soapData || []);
            setHepPlans(hepData || []);
            setInvoices(invData || []);

            setFormStatus(pData?.status || 'Active');
            setFormReferral(pData?.referral_source || 'Walk-in / Direct');
            setFormClinician(pData?.assigned_clinician || cfg.clinicians?.[0] || 'Dr. Swetha R. M. (PT)');
            setFormPhone(pData?.phone_number || '');
            setFormEmail(pData?.email || '');
            setFormPlanned(pData?.planned_sessions || 10);
            setFormDiagnosis(pData?.diagnosis || '');
            setFormNotes(pData?.notes || '');

            // Fetch intake consent by mobile number or name
            let consentQuery = supabase
                .from('patient_consent_records')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(1);

            if (pData?.phone_number) {
                consentQuery = consentQuery.or(`patient_name.eq.${patientName},mobile_number.eq.${pData.phone_number}`);
            } else {
                consentQuery = consentQuery.eq('patient_name', patientName);
            }
            const { data: cData } = await consentQuery.maybeSingle();
            setIntake(cData || null);
        } catch (err) {
            console.error('Error loading Patient 360:', err);
        } finally {
            setLoading(false);
        }
    }, [patientName]);

    useEffect(() => {
        loadPatient360();
    }, [loadPatient360]);

    if (!patientName) return null;

    const totalSessionsDone = sessions.reduce((acc, s) => acc + Number(s.sessions_count || 1), 0);
    const totalBilled = sessions.reduce((acc, s) => acc + Number(s.fee_amount || 0), 0);
    const totalPaid = sessions.filter(s => s.status === 'Paid').reduce((acc, s) => acc + Number(s.fee_amount || 0), 0);
    const balanceDue = Math.max(0, totalBilled - totalPaid);
    const activePhone = formPhone || patient?.phone_number || intake?.mobile_number || '';

    const handleSaveOverview = async (e) => {
        e.preventDefault();
        if (!supabase) return;
        setSaving(true);
        try {
            const payload = {
                status: formStatus,
                referral_source: formReferral,
                assigned_clinician: formClinician,
                phone_number: formPhone.trim() || null,
                email: formEmail.trim() || null,
                planned_sessions: parseInt(formPlanned, 10) || 10,
                diagnosis: formDiagnosis.trim() || null,
                notes: formNotes.trim() || null
            };

            if (patient?.id) {
                const { error } = await supabase
                    .from('billing_patients')
                    .update(payload)
                    .eq('id', patient.id);
                if (error) throw error;
            } else {
                const { error } = await supabase
                    .from('billing_patients')
                    .insert([{
                        patient_name: patientName,
                        start_date: new Date().toISOString().split('T')[0],
                        ...payload
                    }]);
                if (error) throw error;
            }

            await loadPatient360();
            if (onDataUpdated) onDataUpdated();
            alert('Patient CRM profile saved.');
        } catch (err) {
            alert('Failed to save profile: ' + (err.message || 'Unknown error'));
        } finally {
            setSaving(false);
        }
    };

    const handleAddHep = async (e) => {
        e.preventDefault();
        if (!hepName.trim() || !hepDosage.trim() || !supabase) return;
        try {
            const { error } = await supabase.from('patient_hep_plans').insert([{
                patient_name: patientName,
                phone_number: activePhone || null,
                exercise_name: hepName.trim(),
                dosage: hepDosage.trim(),
                instructions: hepInstructions.trim() || null,
                video_url: hepVideoUrl.trim() || null,
                assigned_by: formClinician || 'Dr. Swetha R. M. (PT)',
                is_active: true
            }]);
            if (error) throw error;
            setHepName('');
            setHepDosage('');
            setHepInstructions('');
            setHepVideoUrl('');
            await loadPatient360();
        } catch (err) {
            alert('Could not add exercise: ' + err.message);
        }
    };

    const handleToggleHep = async (item) => {
        if (!supabase) return;
        await supabase.from('patient_hep_plans').update({ is_active: !item.is_active }).eq('id', item.id);
        await loadPatient360();
    };

    const handleDeleteHep = async (id) => {
        if (!confirm('Remove this exercise from the Home Exercise Plan?')) return;
        if (!supabase) return;
        await supabase.from('patient_hep_plans').delete().eq('id', id);
        await loadPatient360();
    };

    const handleAddQuickSoap = async (e) => {
        e.preventDefault();
        if (!soapS.trim() || !soapO.trim() || !soapA.trim() || !soapP.trim() || !supabase) return;
        try {
            const painVal = soapPain === '' ? null : Math.min(10, Math.max(0, parseInt(soapPain, 10)));
            const { error } = await supabase.from('clinical_soap_notes').insert([{
                patient_name: patientName,
                session_date: soapDate,
                pain_score: painVal,
                clinician_name: formClinician || 'Dr. Swetha R. M. (PT)',
                subjective: soapS.trim(),
                objective: soapO.trim(),
                assessment: soapA.trim(),
                plan: soapP.trim()
            }]);
            if (error) throw error;
            setSoapPain('');
            setSoapS('');
            setSoapO('');
            setSoapA('');
            setSoapP('');
            await loadPatient360();
        } catch (err) {
            alert('Could not save SOAP note: ' + err.message);
        }
    };

    // Build Pain Score trend points (oldest -> newest)
    const painHistory = [];
    if (intake && intake.pain_scale !== null && intake.pain_scale !== undefined) {
        painHistory.push({
            label: 'Intake',
            date: new Date(intake.created_at).toISOString().split('T')[0],
            score: Number(intake.pain_scale)
        });
    }
    [...soapNotes]
        .filter(n => n.pain_score !== null && n.pain_score !== undefined)
        .reverse()
        .forEach(n => {
            painHistory.push({
                label: n.session_date?.slice(5) || 'Visit',
                date: n.session_date,
                score: Number(n.pain_score)
            });
        });

    const clinicians = settings?.clinicians || ['Dr. Swetha R. M. (PT)'];

    return (
        <div className="modal active" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="modal-content" style={{ maxWidth: '860px', width: '95%', maxHeight: '92vh', padding: '24px' }}>
                <button type="button" className="close-modal" onClick={onClose}>&times;</button>

                {/* HEADER */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', paddingRight: '32px', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '14px', marginBottom: '16px' }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '22px', fontWeight: 800, color: 'var(--secondary)' }}>
                                {patientName}
                            </h2>
                            <span className={`file-badge ${formStatus === 'Active' ? 'badge-teal' : formStatus === 'Discharged' ? '' : 'badge-gold'}`}>
                                {formStatus}
                            </span>
                            <span className="file-badge">{formReferral}</span>
                        </div>
                        <div style={{ fontSize: '12.5px', color: 'var(--gray)', marginTop: '4px' }}>
                            📞 {activePhone || 'No phone'} &bull; 🩺 {formClinician} &bull; Sessions: <strong>{totalSessionsDone}/{formPlanned}</strong> &bull; Balance: <strong style={{ color: balanceDue > 0 ? '#ef4444' : '#15803d' }}>₹{balanceDue.toLocaleString('en-IN')}</strong>
                        </div>
                    </div>

                    {/* 1-CLICK WHATSAPP BAR */}
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            className="btn-action"
                            style={{ padding: '6px 10px', fontSize: '11.5px', background: '#dcfce7', color: '#15803d' }}
                            onClick={() => sendConsentLink({ phone: activePhone, name: patientName, templates: settings?.whatsapp_templates })}
                        >
                            💬 Consent Form
                        </button>
                        <button
                            type="button"
                            className="btn-action"
                            style={{ padding: '6px 10px', fontSize: '11.5px', background: '#e0f2fe', color: '#0369a1' }}
                            onClick={() => sendPortalLink({ phone: activePhone, name: patientName, templates: settings?.whatsapp_templates })}
                        >
                            💬 Portal &amp; HEP
                        </button>
                        {balanceDue > 0 && (
                            <button
                                type="button"
                                className="btn-action"
                                style={{ padding: '6px 10px', fontSize: '11.5px', background: '#fef2f2', color: '#b91c1c' }}
                                onClick={() => sendPaymentReminder({ phone: activePhone, name: patientName, balance: balanceDue, templates: settings?.whatsapp_templates })}
                            >
                                💬 Due ₹{balanceDue.toLocaleString('en-IN')}
                            </button>
                        )}
                        <button
                            type="button"
                            className="btn-action"
                            style={{ padding: '6px 10px', fontSize: '11.5px', background: '#fef3c7', color: '#b45309' }}
                            onClick={() => sendReviewRequest({ phone: activePhone, name: patientName, reviewUrl: settings?.google_review_url, templates: settings?.whatsapp_templates })}
                        >
                            ⭐ Review
                        </button>
                    </div>
                </div>

                {/* TABS */}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '18px' }}>
                    {[
                        { id: 'overview', label: '👤 Overview & Intake' },
                        { id: 'clinical', label: `📈 Pain & SOAP (${soapNotes.length})` },
                        { id: 'hep', label: `🏃 Home Exercises (${hepPlans.filter(h => h.is_active).length})` },
                        { id: 'billing', label: `💳 Sessions & Invoices (${sessions.length})` }
                    ].map(tab => (
                        <button
                            key={tab.id}
                            type="button"
                            className={activeTab === tab.id ? 'btn-action btn-action-primary' : 'btn-action btn-action-outline'}
                            style={{ padding: '7px 12px', fontSize: '12.5px' }}
                            onClick={() => setActiveTab(tab.id)}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {loading ? (
                    <div style={{ textAlign: 'center', padding: '40px', color: 'var(--gray)' }}>Loading Patient 360° record...</div>
                ) : (
                    <>
                        {/* TAB 1: OVERVIEW & INTAKE */}
                        {activeTab === 'overview' && (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '18px' }}>
                                <form onSubmit={handleSaveOverview} style={{ background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid var(--gray-light)' }}>
                                    <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '14px', marginBottom: '12px', color: 'var(--secondary)' }}>CRM Profile &amp; Lifecycle</h4>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                                        <div>
                                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Patient Status</label>
                                            <select className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={formStatus} onChange={e => setFormStatus(e.target.value)}>
                                                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Planned Sessions</label>
                                            <input type="number" min="1" className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={formPlanned} onChange={e => setFormPlanned(e.target.value)} />
                                        </div>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                                        <div>
                                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Referral Source</label>
                                            <select className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={formReferral} onChange={e => setFormReferral(e.target.value)}>
                                                {REFERRAL_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Assigned Clinician</label>
                                            <select className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={formClinician} onChange={e => setFormClinician(e.target.value)}>
                                                {clinicians.map(c => <option key={c} value={c}>{c}</option>)}
                                            </select>
                                        </div>
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                                        <div>
                                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Mobile Number</label>
                                            <input type="tel" className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={formPhone} onChange={e => setFormPhone(e.target.value)} placeholder="10-digit mobile" />
                                        </div>
                                        <div>
                                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Email</label>
                                            <input type="email" className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={formEmail} onChange={e => setFormEmail(e.target.value)} placeholder="Optional" />
                                        </div>
                                    </div>

                                    <div style={{ marginBottom: '10px' }}>
                                        <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Primary Diagnosis / Condition</label>
                                        <input type="text" className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={formDiagnosis} onChange={e => setFormDiagnosis(e.target.value)} placeholder="e.g. L5-S1 Disc Bulge / Rotator Cuff Tendinopathy" />
                                    </div>

                                    <div style={{ marginBottom: '14px' }}>
                                        <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Internal CRM Notes</label>
                                        <textarea className="search-input" rows="2" style={{ width: '100%', minWidth: 0, padding: '8px', resize: 'vertical' }} value={formNotes} onChange={e => setFormNotes(e.target.value)} placeholder="Preferences, doctor referral details, follow-up notes..." />
                                    </div>

                                    <button type="submit" className="btn-action btn-action-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={saving}>
                                        {saving ? 'Saving...' : 'Save CRM Profile'}
                                    </button>
                                </form>

                                <div style={{ background: '#ffffff', padding: '16px', borderRadius: '10px', border: '1px solid var(--gray-light)' }}>
                                    <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '14px', marginBottom: '12px', color: 'var(--secondary)' }}>Digital Consent &amp; Medical Intake</h4>
                                    {intake ? (
                                        <div style={{ fontSize: '12.5px', display: 'flex', flexDirection: 'column', gap: '8px', color: 'var(--secondary)' }}>
                                            <div><strong>Age / Gender:</strong> {intake.age} / {intake.gender} ({intake.occupation || 'N/A'})</div>
                                            <div><strong>Primary Complaint:</strong> {intake.primary_complaint}</div>
                                            <div><strong>Initial Pain Score:</strong> <span style={{ color: '#ef4444', fontWeight: 700 }}>{intake.pain_scale}/10</span></div>
                                            <div><strong>Allergies:</strong> {intake.allergies || 'None'}</div>
                                            <div><strong>Medical History:</strong> {intake.medical_history || 'None'}</div>
                                            <div><strong>Conditions:</strong> {Array.isArray(intake.health_history) ? intake.health_history.join(', ') : (intake.health_history || 'None')}</div>
                                            <div><strong>Emergency Contact:</strong> {intake.emergency_contact_name} ({intake.emergency_relationship}) {intake.emergency_contact_number ? `• ${intake.emergency_contact_number}` : ''}</div>
                                            <div><strong>Consents:</strong> Physio: <em>{intake.physio_consent}</em> | Needling: <em>{intake.needling_consent || 'N/A'}</em></div>
                                        </div>
                                    ) : (
                                        <div style={{ textAlign: 'center', padding: '24px 10px', color: 'var(--gray)', fontSize: '12.5px' }}>
                                            No digital consent form submitted yet for this patient.
                                            <div style={{ marginTop: '12px' }}>
                                                <button type="button" className="btn-action btn-action-teal" style={{ fontSize: '12px' }} onClick={() => sendConsentLink({ phone: activePhone, name: patientName, templates: settings?.whatsapp_templates })}>
                                                    💬 Send Consent Form via WhatsApp
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* TAB 2: PAIN CHART & SOAP NOTES */}
                        {activeTab === 'clinical' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                {/* Pain Progression Chart */}
                                <div style={{ background: '#f8fafc', padding: '14px 16px', borderRadius: '10px', border: '1px solid var(--gray-light)' }}>
                                    <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '13.5px', marginBottom: '10px', color: 'var(--secondary)' }}>
                                        Pain Score Progression (0 = No Pain, 10 = Severe)
                                    </h4>
                                    {painHistory.length === 0 ? (
                                        <p style={{ fontSize: '12px', color: 'var(--gray)' }}>Log a pain score in SOAP notes below (or complete intake consent) to track recovery trend.</p>
                                    ) : (
                                        <svg viewBox="0 0 500 110" width="100%" height="110" style={{ overflow: 'visible' }}>
                                            <line x1="25" y1="88" x2="475" y2="88" stroke="#cbd5e1" strokeWidth="1" />
                                            {painHistory.length > 1 && (
                                                <path
                                                    fill="none"
                                                    stroke="#14B8A6"
                                                    strokeWidth="2.5"
                                                    d={painHistory.map((pt, i) => {
                                                        const x = 35 + (i / (painHistory.length - 1)) * 430;
                                                        const y = 85 - (pt.score / 10) * 65;
                                                        return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                                                    }).join(' ')}
                                                />
                                            )}
                                            {painHistory.map((pt, i) => {
                                                const ratio = painHistory.length > 1 ? i / (painHistory.length - 1) : 0.5;
                                                const x = 35 + ratio * 430;
                                                const y = 85 - (pt.score / 10) * 65;
                                                return (
                                                    <g key={i}>
                                                        <circle cx={x} cy={y} r="5" fill={pt.score >= 7 ? '#ef4444' : pt.score >= 4 ? '#f59e0b' : '#10b981'} stroke="#fff" strokeWidth="2" />
                                                        <text x={x} y={y - 9} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">{pt.score}/10</text>
                                                        <text x={x} y="103" textAnchor="middle" fontSize="9.5" fill="#64748b">{pt.label}</text>
                                                    </g>
                                                );
                                            })}
                                        </svg>
                                    )}
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '16px' }}>
                                    <form onSubmit={handleAddQuickSoap} style={{ background: '#ffffff', padding: '14px', borderRadius: '10px', border: '1px solid var(--gray-light)' }}>
                                        <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '13.5px', marginBottom: '10px' }}>✍️ Quick SOAP Note</h4>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
                                            <div>
                                                <label style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--gray)' }}>Date</label>
                                                <input type="date" className="search-input" style={{ width: '100%', minWidth: 0, padding: '7px' }} value={soapDate} onChange={e => setSoapDate(e.target.value)} required />
                                            </div>
                                            <div>
                                                <label style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--gray)' }}>Pain Score (0–10)</label>
                                                <input type="number" min="0" max="10" className="search-input" style={{ width: '100%', minWidth: 0, padding: '7px' }} value={soapPain} onChange={e => setSoapPain(e.target.value)} placeholder="e.g. 4" />
                                            </div>
                                        </div>
                                        <input className="search-input" style={{ width: '100%', minWidth: 0, padding: '7px', marginBottom: '7px' }} placeholder="S — Subjective symptoms *" value={soapS} onChange={e => setSoapS(e.target.value)} required />
                                        <input className="search-input" style={{ width: '100%', minWidth: 0, padding: '7px', marginBottom: '7px' }} placeholder="O — Objective findings / ROM *" value={soapO} onChange={e => setSoapO(e.target.value)} required />
                                        <input className="search-input" style={{ width: '100%', minWidth: 0, padding: '7px', marginBottom: '7px' }} placeholder="A — Assessment *" value={soapA} onChange={e => setSoapA(e.target.value)} required />
                                        <input className="search-input" style={{ width: '100%', minWidth: 0, padding: '7px', marginBottom: '10px' }} placeholder="P — Treatment plan *" value={soapP} onChange={e => setSoapP(e.target.value)} required />
                                        <button type="submit" className="btn-action btn-action-teal" style={{ width: '100%', justifyContent: 'center' }}>Log SOAP Note</button>
                                    </form>

                                    <div style={{ maxHeight: '300px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                        {soapNotes.length === 0 ? (
                                            <div style={{ textAlign: 'center', padding: '30px', color: 'var(--gray)', fontSize: '12.5px', border: '1px dashed var(--gray-light)', borderRadius: '8px' }}>
                                                No SOAP notes logged yet.
                                            </div>
                                        ) : soapNotes.map(n => (
                                            <div key={n.id} style={{ padding: '12px', border: '1px solid var(--gray-light)', borderRadius: '8px', fontSize: '12px', background: '#fff' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontWeight: 700 }}>
                                                    <span>{n.session_date} &bull; {n.clinician_name || 'Dr. Swetha R. M.'}</span>
                                                    {n.pain_score !== null && n.pain_score !== undefined && (
                                                        <span style={{ color: '#ef4444' }}>Pain: {n.pain_score}/10</span>
                                                    )}
                                                </div>
                                                <div><strong>S:</strong> {n.subjective}</div>
                                                <div><strong>O:</strong> {n.objective}</div>
                                                <div><strong>A:</strong> {n.assessment}</div>
                                                <div><strong>P:</strong> {n.plan}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* TAB 3: PERSONALIZED HOME EXERCISE PLAN (HEP) */}
                        {activeTab === 'hep' && (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '18px' }}>
                                <form onSubmit={handleAddHep} style={{ background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid var(--gray-light)' }}>
                                    <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '14px', marginBottom: '10px' }}>➕ Assign Home Exercise</h4>
                                    <p style={{ fontSize: '11.5px', color: 'var(--gray)', marginBottom: '12px' }}>
                                        Active exercises appear immediately on the patient&apos;s personal Portal link!
                                    </p>
                                    <div style={{ marginBottom: '10px' }}>
                                        <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Exercise Name *</label>
                                        <input type="text" className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={hepName} onChange={e => setHepName(e.target.value)} placeholder="e.g. Glute Bridges / Chin Tucks" required />
                                    </div>
                                    <div style={{ marginBottom: '10px' }}>
                                        <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Sets / Reps / Frequency *</label>
                                        <input type="text" className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={hepDosage} onChange={e => setHepDosage(e.target.value)} placeholder="e.g. 10 reps × 2 sets, twice daily" required />
                                    </div>
                                    <div style={{ marginBottom: '10px' }}>
                                        <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Cues / Precautions</label>
                                        <textarea className="search-input" rows="2" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={hepInstructions} onChange={e => setHepInstructions(e.target.value)} placeholder="e.g. Keep spine neutral, hold 5 sec at top, stop if sharp pain" />
                                    </div>
                                    <div style={{ marginBottom: '14px' }}>
                                        <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Demo Video Link (Optional)</label>
                                        <input type="url" className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={hepVideoUrl} onChange={e => setHepVideoUrl(e.target.value)} placeholder="https://youtube.com/..." />
                                    </div>
                                    <button type="submit" className="btn-action btn-action-primary" style={{ width: '100%', justifyContent: 'center' }}>Add to Patient HEP</button>
                                </form>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '14px' }}>Assigned Exercises ({hepPlans.length})</h4>
                                        {activePhone && (
                                            <a href={`/dashboard/patient/${encodeURIComponent(activePhone)}`} target="_blank" rel="noopener noreferrer" className="btn-action btn-action-outline" style={{ padding: '4px 10px', fontSize: '11.5px' }}>
                                                👁️ Preview Portal
                                            </a>
                                        )}
                                    </div>
                                    {hepPlans.length === 0 ? (
                                        <div style={{ textAlign: 'center', padding: '28px', color: 'var(--gray)', fontSize: '12.5px', border: '1px dashed var(--gray-light)', borderRadius: '8px' }}>
                                            No personalized exercises assigned yet. Add exercises on the left.
                                        </div>
                                    ) : hepPlans.map(ex => (
                                        <div key={ex.id} style={{ padding: '12px', borderRadius: '8px', border: '1px solid var(--gray-light)', background: ex.is_active ? '#fff' : '#f8fafc', opacity: ex.is_active ? 1 : 0.65 }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                                                <div>
                                                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--secondary)' }}>
                                                        {ex.exercise_name}{' '}
                                                        <span className={`file-badge ${ex.is_active ? 'badge-teal' : ''}`}>{ex.is_active ? 'Active' : 'Paused'}</span>
                                                    </div>
                                                    <div style={{ fontSize: '12px', color: 'var(--primary)', fontWeight: 600, marginTop: '2px' }}>{ex.dosage}</div>
                                                    {ex.instructions && <p style={{ fontSize: '12px', color: 'var(--gray)', marginTop: '4px' }}>{ex.instructions}</p>}
                                                    {ex.video_url && (
                                                        <a href={ex.video_url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '11.5px', color: '#2563eb', display: 'inline-block', marginTop: '4px' }}>
                                                            ▶ Watch Demo Video
                                                        </a>
                                                    )}
                                                </div>
                                                <div style={{ display: 'flex', gap: '6px' }}>
                                                    <button type="button" className="btn-action btn-action-outline" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => handleToggleHep(ex)}>
                                                        {ex.is_active ? 'Pause' : 'Resume'}
                                                    </button>
                                                    <button type="button" className="btn-action" style={{ padding: '4px 8px', fontSize: '11px', color: '#ef4444', background: '#fef2f2' }} onClick={() => handleDeleteHep(ex.id)}>
                                                        ✕
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* TAB 4: SESSIONS & SAVED INVOICES */}
                        {activeTab === 'billing' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                <div className="table-responsive">
                                    <table className="admin-table" style={{ fontSize: '12.5px' }}>
                                        <thead>
                                            <tr>
                                                <th>Date</th>
                                                <th>Therapy</th>
                                                <th>Clinician</th>
                                                <th style={{ textAlign: 'center' }}>Sessions</th>
                                                <th>Fee</th>
                                                <th>Mode</th>
                                                <th>Status</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {sessions.length === 0 ? (
                                                <tr><td colSpan="7" style={{ textAlign: 'center', color: 'var(--gray)', padding: '18px' }}>No treatment sessions logged yet.</td></tr>
                                            ) : sessions.map(s => (
                                                <tr key={s.id}>
                                                    <td>{s.session_date}</td>
                                                    <td style={{ fontWeight: 600 }}>{s.therapy_type}</td>
                                                    <td>{s.clinician_name || 'Dr. Swetha R. M. (PT)'}</td>
                                                    <td style={{ textAlign: 'center' }}>{s.sessions_count}</td>
                                                    <td style={{ fontWeight: 700 }}>₹{Number(s.fee_amount || 0).toLocaleString('en-IN')}</td>
                                                    <td>{s.payment_mode || 'UPI'}</td>
                                                    <td style={{ fontWeight: 700, color: s.status === 'Paid' ? '#15803d' : '#b45309' }}>{s.status}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {invoices.length > 0 && (
                                    <div>
                                        <h4 style={{ fontFamily: 'var(--font-heading)', fontSize: '14px', marginBottom: '8px' }}>Saved GST Invoices ({invoices.length})</h4>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                            {invoices.map(inv => (
                                                <div key={inv.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid var(--gray-light)', fontSize: '12.5px', flexWrap: 'wrap', gap: '8px' }}>
                                                    <div>
                                                        <strong>{inv.bill_no}</strong> &bull; {inv.invoice_date} &bull; {inv.payment_mode}
                                                    </div>
                                                    <div>
                                                        Total: <strong>₹{Number(inv.grand_total || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                                                        {inv.include_gst ? ' (incl. GST)' : ''}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

