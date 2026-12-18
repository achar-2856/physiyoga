import React, { useState, useEffect } from 'react';
import { DEFAULT_CLINIC_SETTINGS, fetchClinicSettings, saveClinicSettings } from '../utils/clinicSettings';

export default function Settings() {
    const [settings, setSettings] = useState(DEFAULT_CLINIC_SETTINGS);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [savedMsg, setSavedMsg] = useState('');

    // New clinician & rate card inputs
    const [newClinician, setNewClinician] = useState('');
    const [newTherapy, setNewTherapy] = useState('');
    const [newTherapyFee, setNewTherapyFee] = useState('1000');

    useEffect(() => {
        fetchClinicSettings().then(data => {
            setSettings(data);
            setLoading(false);
        });
    }, []);

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        setSavedMsg('');
        const { data, error } = await saveClinicSettings(settings);
        setSaving(false);
        if (error) {
            alert('Failed to save settings: ' + error.message);
        } else {
            setSettings(data);
            setSavedMsg('✅ Clinic settings saved to Supabase!');
            setTimeout(() => setSavedMsg(''), 3500);
        }
    };

    const addClinician = () => {
        const name = newClinician.trim();
        if (!name) return;
        if (settings.clinicians.includes(name)) return;
        setSettings(prev => ({ ...prev, clinicians: [...prev.clinicians, name] }));
        setNewClinician('');
    };

    const removeClinician = (name) => {
        if (settings.clinicians.length <= 1) {
            alert('At least one clinician must remain in the roster.');
            return;
        }
        setSettings(prev => ({ ...prev, clinicians: prev.clinicians.filter(c => c !== name) }));
    };

    const addRateCardItem = () => {
        const therapy = newTherapy.trim();
        if (!therapy) return;
        const fee = Math.max(0, parseInt(newTherapyFee, 10) || 0);
        setSettings(prev => ({
            ...prev,
            rate_card: [...prev.rate_card.filter(r => r.therapy !== therapy), { therapy, fee }]
        }));
        setNewTherapy('');
        setNewTherapyFee('1000');
    };

    const removeRateCardItem = (therapy) => {
        setSettings(prev => ({
            ...prev,
            rate_card: prev.rate_card.filter(r => r.therapy !== therapy)
        }));
    };

    const updateTemplate = (key, value) => {
        setSettings(prev => ({
            ...prev,
            whatsapp_templates: { ...prev.whatsapp_templates, [key]: value }
        }));
    };

    if (loading) {
        return <div className="admin-card" style={{ textAlign: 'center', color: 'var(--gray)', padding: '40px' }}>Loading live clinic configuration...</div>;
    }

    return (
        <form onSubmit={handleSave}>
            <div className="section-header">
                <div className="section-title">
                    <h1>Clinic Settings &amp; CRM Configuration</h1>
                    <p>Manage GST tax defaults, invoice numbering, clinicians, rate card, and WhatsApp templates.</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    {savedMsg && <span style={{ fontSize: '13px', fontWeight: 700, color: '#15803d' }}>{savedMsg}</span>}
                    <button type="submit" className="btn-action btn-action-primary" disabled={saving}>
                        {saving ? 'Saving...' : '💾 Save All Settings'}
                    </button>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
                {/* Card 1: Clinic Identity & GST */}
                <div className="admin-card" style={{ marginBottom: 0 }}>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '16px', marginBottom: '16px', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '10px' }}>
                        🏥 Clinic Details &amp; GST Tax Defaults
                    </h3>
                    <div className="form-group" style={{ marginBottom: '12px' }}>
                        <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Clinic Name</label>
                        <input type="text" className="search-input" style={{ width: '100%' }} value={settings.clinic_name} onChange={e => setSettings({ ...settings, clinic_name: e.target.value })} />
                    </div>
                    <div className="form-group" style={{ marginBottom: '12px' }}>
                        <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Full Clinic Address (Shown on Invoices)</label>
                        <textarea className="search-input" rows="2" style={{ width: '100%' }} value={settings.clinic_address} onChange={e => setSettings({ ...settings, clinic_address: e.target.value })} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                        <div>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Clinic Phone</label>
                            <input type="text" className="search-input" style={{ width: '100%', minWidth: 0 }} value={settings.clinic_phone} onChange={e => setSettings({ ...settings, clinic_phone: e.target.value })} />
                        </div>
                        <div>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Clinic Email</label>
                            <input type="email" className="search-input" style={{ width: '100%', minWidth: 0 }} value={settings.clinic_email} onChange={e => setSettings({ ...settings, clinic_email: e.target.value })} />
                        </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                        <div>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>GSTIN</label>
                            <input type="text" className="search-input" style={{ width: '100%', minWidth: 0 }} value={settings.gstin} onChange={e => setSettings({ ...settings, gstin: e.target.value })} />
                        </div>
                        <div>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Default CGST %</label>
                            <input type="number" step="0.5" min="0" className="search-input" style={{ width: '100%', minWidth: 0 }} value={settings.default_cgst} onChange={e => setSettings({ ...settings, default_cgst: e.target.value })} />
                        </div>
                        <div>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Default SGST %</label>
                            <input type="number" step="0.5" min="0" className="search-input" style={{ width: '100%', minWidth: 0 }} value={settings.default_sgst} onChange={e => setSettings({ ...settings, default_sgst: e.target.value })} />
                        </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                        <div>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Invoice Prefix</label>
                            <input type="text" className="search-input" style={{ width: '100%', minWidth: 0 }} value={settings.invoice_prefix} onChange={e => setSettings({ ...settings, invoice_prefix: e.target.value })} />
                        </div>
                        <div>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Next Bill Sequence #</label>
                            <input type="number" min="1" className="search-input" style={{ width: '100%', minWidth: 0 }} value={settings.next_invoice_seq} onChange={e => setSettings({ ...settings, next_invoice_seq: e.target.value })} />
                        </div>
                    </div>
                    <div className="form-group">
                        <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Google Review URL (for WhatsApp Review Requests)</label>
                        <input type="url" className="search-input" style={{ width: '100%' }} value={settings.google_review_url} onChange={e => setSettings({ ...settings, google_review_url: e.target.value })} />
                    </div>
                </div>

                {/* Card 2: Clinicians Roster & Rate Card */}
                <div className="admin-card" style={{ marginBottom: 0 }}>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '16px', marginBottom: '14px', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '10px' }}>
                        🩺 Clinicians Roster &amp; Therapy Rate Card
                    </h3>
                    <div style={{ marginBottom: '18px' }}>
                        <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)', display: 'block', marginBottom: '8px' }}>Active Physiotherapists</label>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                            {settings.clinicians.map(c => (
                                <span key={c} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#f0fdfa', border: '1px solid #99f6e4', color: '#0f766e', padding: '5px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 600 }}>
                                    {c}
                                    <button type="button" onClick={() => removeClinician(c)} style={{ border: 'none', background: 'none', color: '#ef4444', cursor: 'pointer', fontWeight: 700 }}>×</button>
                                </span>
                            ))}
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <input type="text" className="search-input" style={{ flex: 1, minWidth: 0, padding: '8px 10px' }} value={newClinician} onChange={e => setNewClinician(e.target.value)} placeholder="Add new clinician (e.g. Dr. Priya (PT))" />
                            <button type="button" className="btn-action btn-action-teal" onClick={addClinician}>+ Add</button>
                        </div>
                    </div>

                    <div>
                        <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)', display: 'block', marginBottom: '8px' }}>Standard Therapy Rate Card (Auto-fills Billing)</label>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px', maxHeight: '190px', overflowY: 'auto' }}>
                            {settings.rate_card.map(r => (
                                <div key={r.therapy} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 10px', background: '#f8fafc', borderRadius: '6px', border: '1px solid var(--gray-light)', fontSize: '12.5px' }}>
                                    <span><strong>{r.therapy}</strong> — ₹{Number(r.fee).toLocaleString('en-IN')}</span>
                                    <button type="button" onClick={() => removeRateCardItem(r.therapy)} style={{ border: 'none', background: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '12px' }}>Remove</button>
                                </div>
                            ))}
                        </div>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <input type="text" className="search-input" style={{ flex: 2, minWidth: '140px', padding: '8px 10px' }} value={newTherapy} onChange={e => setNewTherapy(e.target.value)} placeholder="Therapy name" />
                            <input type="number" className="search-input" style={{ width: '90px', minWidth: 0, padding: '8px' }} value={newTherapyFee} onChange={e => setNewTherapyFee(e.target.value)} placeholder="Fee ₹" />
                            <button type="button" className="btn-action btn-action-teal" onClick={addRateCardItem}>+ Add</button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Card 3: WhatsApp Templates */}
            <div className="admin-card" style={{ marginTop: '24px' }}>
                <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '16px', marginBottom: '8px', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '10px' }}>
                    💬 1-Click WhatsApp Message Templates
                </h3>
                <p style={{ fontSize: '12px', color: 'var(--gray)', marginBottom: '16px' }}>
                    Available placeholders: <code>{'{name}'}</code>, <code>{'{date}'}</code>, <code>{'{time}'}</code>, <code>{'{clinician}'}</code>, <code>{'{link}'}</code>, <code>{'{balance}'}</code>
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px' }}>
                    {[
                        { key: 'reminder', label: 'Appointment Reminder' },
                        { key: 'consent', label: 'Digital Consent Link' },
                        { key: 'portal', label: 'Patient Portal & Home Exercises' },
                        { key: 'payment', label: 'Pending Balance Reminder' },
                        { key: 'review', label: 'Google Review Request' }
                    ].map(tpl => (
                        <div key={tpl.key}>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)', display: 'block', marginBottom: '4px' }}>{tpl.label}</label>
                            <textarea
                                className="search-input"
                                rows="3"
                                style={{ width: '100%', minWidth: 0, padding: '8px', fontSize: '12.5px' }}
                                value={settings.whatsapp_templates?.[tpl.key] || ''}
                                onChange={e => updateTemplate(tpl.key, e.target.value)}
                            />
                        </div>
                    ))}
                </div>
            </div>
        </form>
    );
}
