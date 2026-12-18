import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { fetchClinicSettings } from '../utils/clinicSettings';
import { openWhatsApp, sendConsentLink } from '../utils/whatsapp';

const STAGES = [
    { key: 'New', label: 'New Inquiry', color: '#2563eb', bg: '#eff6ff' },
    { key: 'Contacted', label: 'Contacted', color: '#b45309', bg: '#fffbeb' },
    { key: 'Booked', label: 'Assessment Booked', color: '#0f766e', bg: '#f0fdfa' },
    { key: 'Converted', label: 'Converted', color: '#15803d', bg: '#f0fdf4' },
    { key: 'Follow-Up', label: 'Follow-Up Later', color: '#6d28d9', bg: '#f5f3ff' },
    { key: 'Lost', label: 'Lost / Closed', color: '#64748b', bg: '#f8fafc' }
];

const REFERRAL_SOURCES = [
    'Website Contact Form',
    'Orthopaedic Doctor Referral',
    'Google Maps / Search',
    'Instagram / Social Media',
    'Walk-in / Direct',
    'Word of Mouth / Patient Referral',
    'Phone Call',
    'Other'
];

export default function LeadsPipeline({ onOpenPatient }) {
    const [leads, setLeads] = useState([]);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState('kanban'); // 'kanban' | 'list'
    const [search, setSearch] = useState('');
    const [stageFilter, setStageFilter] = useState('');
    const [settings, setSettings] = useState(null);

    // Add Lead Modal state
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [service, setService] = useState('Musculoskeletal Physiotherapy');
    const [referral, setReferral] = useState('Phone Call');
    const [prefDate, setPrefDate] = useState('');
    const [prefTime, setPrefTime] = useState('');
    const [followUpDate, setFollowUpDate] = useState('');
    const [notes, setNotes] = useState('');

    const loadLeads = async () => {
        setLoading(true);
        try {
            const cfg = await fetchClinicSettings();
            setSettings(cfg);
            if (!supabase) {
                setLoading(false);
                return;
            }
            const { data, error } = await supabase
                .from('clinic_leads')
                .select('*')
                .order('created_at', { ascending: false });
            if (!error) setLeads(data || []);
        } catch (err) {
            console.error('Failed to load leads:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadLeads();
    }, []);

    const handleAddLead = async (e) => {
        e.preventDefault();
        if (!fullName.trim() || !supabase) return;
        try {
            const { error } = await supabase.from('clinic_leads').insert([{
                full_name: fullName.trim(),
                phone_number: phone.trim() || null,
                email: email.trim() || null,
                service_requested: service.trim() || null,
                referral_source: referral,
                preferred_date: prefDate || null,
                preferred_time: prefTime || null,
                follow_up_date: followUpDate || null,
                stage: 'New',
                notes: notes.trim() || null
            }]);
            if (error) throw error;
            setIsAddOpen(false);
            setFullName('');
            setPhone('');
            setEmail('');
            setPrefDate('');
            setPrefTime('');
            setFollowUpDate('');
            setNotes('');
            await loadLeads();
        } catch (err) {
            alert('Failed to add lead: ' + err.message);
        }
    };

    const handleStageChange = async (leadId, newStage) => {
        if (!supabase) return;
        setLeads(prev => prev.map(l => (l.id === leadId ? { ...l, stage: newStage } : l)));
        await supabase.from('clinic_leads').update({ stage: newStage }).eq('id', leadId);
    };

    const handleConvertToPatient = async (lead) => {
        if (!supabase || !lead) return;
        try {
            const today = new Date().toISOString().split('T')[0];
            const { data: existing } = await supabase
                .from('billing_patients')
                .select('id')
                .eq('patient_name', lead.full_name)
                .maybeSingle();

            if (!existing) {
                const { error: pErr } = await supabase.from('billing_patients').insert([{
                    patient_name: lead.full_name,
                    phone_number: lead.phone_number || null,
                    email: lead.email || null,
                    start_date: lead.preferred_date || today,
                    planned_sessions: 10,
                    status: 'Active',
                    referral_source: lead.referral_source || 'Website Contact Form',
                    diagnosis: lead.service_requested || null,
                    notes: lead.notes || null
                }]);
                if (pErr) throw pErr;
            }

            // If lead had a preferred slot, also add it to clinic_appointments
            if (lead.preferred_date && lead.preferred_time) {
                await supabase.from('clinic_appointments').insert([{
                    patient_name: lead.full_name,
                    phone_number: lead.phone_number || null,
                    appointment_date: lead.preferred_date,
                    appointment_time: lead.preferred_time,
                    status: 'Scheduled',
                    notes: `From Lead (${lead.service_requested || 'Initial Assessment'})`
                }]);
            }

            await supabase.from('clinic_leads').update({ stage: 'Converted' }).eq('id', lead.id);
            await loadLeads();
            if (onOpenPatient) {
                onOpenPatient(lead.full_name);
            } else {
                alert(`${lead.full_name} has been converted to an active patient!`);
            }
        } catch (err) {
            alert('Conversion failed: ' + (err.message || 'Unknown error'));
        }
    };

    const handleDeleteLead = async (id) => {
        if (!confirm('Delete this lead permanently?')) return;
        if (!supabase) return;
        await supabase.from('clinic_leads').delete().eq('id', id);
        await loadLeads();
    };

    const filteredLeads = leads.filter(l => {
        const matchesStage = stageFilter ? l.stage === stageFilter : true;
        const q = search.trim().toLowerCase();
        const matchesSearch = !q ||
            (l.full_name || '').toLowerCase().includes(q) ||
            (l.phone_number || '').includes(q) ||
            (l.service_requested || '').toLowerCase().includes(q) ||
            (l.referral_source || '').toLowerCase().includes(q);
        return matchesStage && matchesSearch;
    });

    const stageCount = (key) => leads.filter(l => l.stage === key).length;

    return (
        <div>
            <div className="section-header">
                <div className="section-title">
                    <h1>Leads &amp; Inquiry Pipeline</h1>
                    <p>Website booking requests from contact.html and manual clinic inquiries in one conversion funnel.</p>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button type="button" className="btn-action btn-action-outline" onClick={() => setViewMode(v => (v === 'kanban' ? 'list' : 'kanban'))}>
                        {viewMode === 'kanban' ? '☰ Table View' : '⊞ Pipeline Board'}
                    </button>
                    <button type="button" className="btn-action btn-action-primary" onClick={() => setIsAddOpen(true)}>
                        <span>+</span> Add New Lead
                    </button>
                </div>
            </div>

            {/* KPI SUMMARY */}
            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-label">New Inquiries</div>
                    <div className="stat-value" style={{ color: '#2563eb' }}>{stageCount('New')}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Contacted / Follow-Up</div>
                    <div className="stat-value gold">{stageCount('Contacted') + stageCount('Follow-Up')}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Assessment Booked</div>
                    <div className="stat-value teal">{stageCount('Booked')}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Converted Patients</div>
                    <div className="stat-value" style={{ color: '#15803d' }}>{stageCount('Converted')}</div>
                </div>
            </div>

            {/* FILTER BAR */}
            <div className="admin-card" style={{ padding: '16px 20px', marginBottom: '20px' }}>
                <div className="filter-bar" style={{ marginBottom: 0 }}>
                    <input
                        type="text"
                        className="search-input"
                        placeholder="Search leads by name, phone, service, or referral..."
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                    <select className="search-input" style={{ minWidth: '160px', width: 'auto' }} value={stageFilter} onChange={e => setStageFilter(e.target.value)}>
                        <option value="">All Stages</option>
                        {STAGES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                    </select>
                    <button type="button" className="btn-action btn-action-outline" onClick={loadLeads} style={{ marginLeft: 'auto' }}>
                        🔄 Refresh
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="admin-card" style={{ textAlign: 'center', color: 'var(--gray)', padding: '36px' }}>Loading leads pipeline...</div>
            ) : viewMode === 'kanban' ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '16px', alignItems: 'start' }}>
                    {STAGES.filter(s => !stageFilter || s.key === stageFilter).map(stage => {
                        const colLeads = filteredLeads.filter(l => (l.stage || 'New') === stage.key);
                        return (
                            <div key={stage.key} className="admin-card" style={{ padding: '14px', marginBottom: 0, borderTop: `4px solid ${stage.color}` }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                                    <strong style={{ fontSize: '13.5px', color: stage.color, fontFamily: 'var(--font-heading)' }}>{stage.label}</strong>
                                    <span className="file-badge" style={{ background: stage.bg, color: stage.color }}>{colLeads.length}</span>
                                </div>
                                {colLeads.length === 0 ? (
                                    <div style={{ fontSize: '12px', color: 'var(--gray)', textAlign: 'center', padding: '18px 8px', border: '1px dashed var(--gray-light)', borderRadius: '8px' }}>
                                        No leads here
                                    </div>
                                ) : (
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                        {colLeads.map(lead => (
                                            <div key={lead.id} style={{ padding: '12px', borderRadius: '8px', border: '1px solid var(--gray-light)', background: '#ffffff', boxShadow: '0 1px 3px rgba(15,23,42,0.04)' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px' }}>
                                                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--secondary)' }}>{lead.full_name}</div>
                                                    <button type="button" onClick={() => handleDeleteLead(lead.id)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '12px' }} title="Delete lead">✕</button>
                                                </div>
                                                <div style={{ fontSize: '11.5px', color: 'var(--gray)', marginTop: '3px' }}>
                                                    {lead.phone_number || 'No phone'} &bull; <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{lead.referral_source}</span>
                                                </div>
                                                {lead.service_requested && (
                                                    <div style={{ fontSize: '11.5px', color: 'var(--secondary)', marginTop: '4px', fontWeight: 500 }}>
                                                        🩺 {lead.service_requested}
                                                    </div>
                                                )}
                                                {lead.preferred_date && (
                                                    <div style={{ fontSize: '11px', color: '#0f766e', marginTop: '3px' }}>
                                                        📅 Pref: {lead.preferred_date} {lead.preferred_time || ''}
                                                    </div>
                                                )}
                                                {lead.follow_up_date && (
                                                    <div style={{ fontSize: '11px', color: '#b45309', marginTop: '3px' }}>
                                                        ⏰ Follow-up: {lead.follow_up_date}
                                                    </div>
                                                )}
                                                {lead.notes && (
                                                    <p style={{ fontSize: '11.5px', color: 'var(--gray)', marginTop: '5px', lineHeight: 1.35 }}>{lead.notes}</p>
                                                )}

                                                <div style={{ marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                    <select
                                                        className="search-input"
                                                        style={{ width: '100%', minWidth: 0, padding: '5px 8px', fontSize: '11.5px' }}
                                                        value={lead.stage || 'New'}
                                                        onChange={e => handleStageChange(lead.id, e.target.value)}
                                                    >
                                                        {STAGES.map(s => <option key={s.key} value={s.key}>Stage: {s.label}</option>)}
                                                    </select>

                                                    <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                                                        {lead.phone_number && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    className="btn-action"
                                                                    style={{ flex: 1, justifyContent: 'center', padding: '5px 6px', fontSize: '11px', background: '#dcfce7', color: '#15803d' }}
                                                                    onClick={() => openWhatsApp(lead.phone_number, `Hi ${lead.full_name}, thank you for contacting Physiyoga Clinic regarding ${lead.service_requested || 'physiotherapy'}. How can we help you schedule your assessment?`)}
                                                                >
                                                                    💬 WhatsApp
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    className="btn-action"
                                                                    style={{ padding: '5px 7px', fontSize: '11px', background: '#e0f2fe', color: '#0369a1' }}
                                                                    title="Send Digital Consent Link"
                                                                    onClick={() => sendConsentLink({ phone: lead.phone_number, name: lead.full_name, templates: settings?.whatsapp_templates })}
                                                                >
                                                                    📝
                                                                </button>
                                                            </>
                                                        )}
                                                        {lead.stage !== 'Converted' && (
                                                            <button
                                                                type="button"
                                                                className="btn-action btn-action-teal"
                                                                style={{ width: '100%', justifyContent: 'center', padding: '5px 8px', fontSize: '11px' }}
                                                                onClick={() => handleConvertToPatient(lead)}
                                                            >
                                                                ✅ Convert to Patient
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="admin-card">
                    <div className="table-responsive">
                        <table className="admin-table" style={{ fontSize: '13px' }}>
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Name &amp; Phone</th>
                                    <th>Service</th>
                                    <th>Referral Source</th>
                                    <th>Stage</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredLeads.length === 0 ? (
                                    <tr><td colSpan="6" style={{ textAlign: 'center', color: 'var(--gray)', padding: '24px' }}>No leads found.</td></tr>
                                ) : filteredLeads.map(lead => (
                                    <tr key={lead.id}>
                                        <td>{new Date(lead.created_at).toLocaleDateString('en-IN')}</td>
                                        <td>
                                            <div style={{ fontWeight: 700, color: 'var(--secondary)' }}>{lead.full_name}</div>
                                            <div style={{ fontSize: '11.5px', color: 'var(--gray)' }}>{lead.phone_number || 'N/A'}</div>
                                        </td>
                                        <td>{lead.service_requested || 'General'}</td>
                                        <td><span className="file-badge">{lead.referral_source}</span></td>
                                        <td>
                                            <select
                                                className="search-input"
                                                style={{ minWidth: '130px', padding: '5px 8px', fontSize: '12px' }}
                                                value={lead.stage || 'New'}
                                                onChange={e => handleStageChange(lead.id, e.target.value)}
                                            >
                                                {STAGES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                                            </select>
                                        </td>
                                        <td style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                            {lead.phone_number && (
                                                <button
                                                    type="button"
                                                    className="btn-action"
                                                    style={{ padding: '5px 8px', fontSize: '11.5px', background: '#dcfce7', color: '#15803d' }}
                                                    onClick={() => openWhatsApp(lead.phone_number, `Hi ${lead.full_name}, following up from Physiyoga Clinic regarding your inquiry!`)}
                                                >
                                                    💬 WA
                                                </button>
                                            )}
                                            {lead.stage !== 'Converted' && (
                                                <button type="button" className="btn-action btn-action-teal" style={{ padding: '5px 8px', fontSize: '11.5px' }} onClick={() => handleConvertToPatient(lead)}>
                                                    Convert
                                                </button>
                                            )}
                                            <button type="button" className="btn-action" style={{ padding: '5px 8px', fontSize: '11.5px', color: '#ef4444', background: '#fef2f2' }} onClick={() => handleDeleteLead(lead.id)}>
                                                Delete
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ADD LEAD MODAL */}
            {isAddOpen && (
                <div className="modal active" onClick={(e) => { if (e.target === e.currentTarget) setIsAddOpen(false); }}>
                    <div className="modal-content" style={{ maxWidth: '520px' }}>
                        <button type="button" className="close-modal" onClick={() => setIsAddOpen(false)}>&times;</button>
                        <h3 className="modal-title">Add New Clinic Lead / Inquiry</h3>
                        <form onSubmit={handleAddLead}>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Full Name *</label>
                                    <input type="text" className="search-input" style={{ width: '100%', minWidth: 0 }} value={fullName} onChange={e => setFullName(e.target.value)} required placeholder="e.g. Karthik Rao" />
                                </div>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Phone Number</label>
                                    <input type="tel" className="search-input" style={{ width: '100%', minWidth: 0 }} value={phone} onChange={e => setPhone(e.target.value)} placeholder="10-digit mobile" />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Service Requested</label>
                                    <input type="text" className="search-input" style={{ width: '100%', minWidth: 0 }} value={service} onChange={e => setService(e.target.value)} />
                                </div>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Referral Source</label>
                                    <select className="search-input" style={{ width: '100%', minWidth: 0 }} value={referral} onChange={e => setReferral(e.target.value)}>
                                        {REFERRAL_SOURCES.map(r => <option key={r} value={r}>{r}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Preferred Date</label>
                                    <input type="date" className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={prefDate} onChange={e => setPrefDate(e.target.value)} />
                                </div>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Preferred Time</label>
                                    <input type="time" className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={prefTime} onChange={e => setPrefTime(e.target.value)} />
                                </div>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Follow-Up Date</label>
                                    <input type="date" className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={followUpDate} onChange={e => setFollowUpDate(e.target.value)} />
                                </div>
                            </div>
                            <div style={{ marginBottom: '12px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Email (Optional)</label>
                                <input type="email" className="search-input" style={{ width: '100%', minWidth: 0 }} value={email} onChange={e => setEmail(e.target.value)} placeholder="email@example.com" />
                            </div>
                            <div style={{ marginBottom: '18px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Notes / Pain Details</label>
                                <textarea className="search-input" rows="2" style={{ width: '100%', minWidth: 0 }} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Referred by Dr. Shivarajaiah for ACL rehab..." />
                            </div>
                            <button type="submit" className="btn-action btn-action-primary" style={{ width: '100%', justifyContent: 'center' }}>Save Lead to Pipeline</button>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

