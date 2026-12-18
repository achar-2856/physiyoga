import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../supabase';

export default function PatientPortal() {
    const { phone } = useParams();
    const [patient, setPatient] = useState(null);
    const [intake, setIntake] = useState(null);
    const [sessions, setSessions] = useState([]);
    const [hepPlans, setHepPlans] = useState([]);
    const [latestPain, setLatestPain] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedReceipt, setSelectedReceipt] = useState(null);

    useEffect(() => {
        async function fetchPatientData() {
            try {
                if (!phone) {
                    setError('Invalid access URL. No phone number provided.');
                    setLoading(false);
                    return;
                }

                if (!supabase) {
                    // Fail gracefully or load mockup
                    loadMockupPatient();
                    return;
                }

                // 1. Fetch patient master record
                const { data: pData, error: pError } = await supabase
                    .from('billing_patients')
                    .select('*')
                    .eq('phone_number', phone)
                    .maybeSingle();

                if (pError) throw pError;

                if (!pData) {
                    // Try by mobile number fallback in intake records
                    const { data: intakeFallback, error: iError } = await supabase
                        .from('patient_consent_records')
                        .select('*')
                        .eq('mobile_number', phone)
                        .order('created_at', { ascending: false })
                        .limit(1)
                        .maybeSingle();

                    if (intakeFallback) {
                        // Create virtual patient
                        const virtualPatient = {
                            patient_name: intakeFallback.patient_name,
                            phone_number: phone,
                            start_date: new Date(intakeFallback.created_at).toISOString().split('T')[0],
                            planned_sessions: 10
                        };
                        setPatient(virtualPatient);
                        setIntake(intakeFallback);
                        fetchSessions(virtualPatient.patient_name);
                        return;
                    }
                    setError('No active patient registration found matching this link.');
                    setLoading(false);
                    return;
                }

                setPatient(pData);

                // 2. Fetch intake consent records for complaint and pain scale
                const { data: iData } = await supabase
                    .from('patient_consent_records')
                    .select('*')
                    .eq('mobile_number', phone)
                    .order('created_at', { ascending: false })
                    .limit(1)
                    .maybeSingle();

                setIntake(iData);

                // 3. Fetch sessions logs
                if (pData.patient_name) {
                    fetchSessions(pData.patient_name);
                } else {
                    setLoading(false);
                }

            } catch (err) {
                console.error("Error loading patient portal data:", err);
                loadMockupPatient();
            }
        }

        async function fetchSessions(name) {
            try {
                const [{ data: sData, error: sError }, { data: hData }, { data: soapData }] = await Promise.all([
                    supabase.from('patient_sessions').select('*').eq('patient_name', name).order('session_date', { ascending: false }),
                    supabase.from('patient_hep_plans').select('*').eq('patient_name', name).eq('is_active', true).order('created_at', { ascending: false }),
                    supabase.from('clinical_soap_notes').select('pain_score, session_date').eq('patient_name', name).not('pain_score', 'is', null).order('session_date', { ascending: false }).limit(1)
                ]);

                if (sError) throw sError;
                setSessions(sData || []);
                setHepPlans(hData || []);
                if (soapData && soapData.length > 0) {
                    setLatestPain(soapData[0].pain_score);
                }
            } catch (err) {
                console.error("Error fetching sessions:", err);
            } finally {
                setLoading(false);
            }
        }

        fetchPatientData();
    }, [phone]);

    const loadMockupPatient = () => {
        const mockName = "Rahul Sharma";
        setPatient({
            patient_name: mockName,
            phone_number: phone,
            start_date: "2026-06-15",
            planned_sessions: 10
        });
        setIntake({
            primary_complaint: "Lower back pain radiating down to left calf (L5-S1 radiculopathy). Sore stiffness on bending.",
            pain_scale: 7
        });
        setSessions([
            { id: 1, patient_name: mockName, therapy_type: 'Physiyoga', sessions_count: 3, fee_amount: 1500, status: 'Paid', session_date: '2026-06-18' },
            { id: 2, patient_name: mockName, therapy_type: 'Sports Rehab', sessions_count: 2, fee_amount: 1200, status: 'Paid', session_date: '2026-06-25' },
            { id: 3, patient_name: mockName, therapy_type: 'Physiyoga', sessions_count: 1, fee_amount: 1500, status: 'Pending', session_date: '2026-07-02' }
        ]);
        setLoading(false);
    };

    if (loading) {
        return (
            <div style={{ display: 'flex', minHeight: '100vh', justifyContent: 'center', alignItems: 'center', backgroundColor: '#FDFBF7', fontFamily: 'var(--font-body)' }}>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ border: '4px solid rgba(0,0,0,0.1)', borderLeftColor: 'var(--primary)', borderRadius: '50%', width: '40px', height: '40px', animation: 'spin 1s linear infinite', margin: '0 auto 15px' }}></div>
                    <span style={{ color: 'var(--gray)', fontSize: '14px', fontWeight: 500 }}>Retrieving recovery milestones...</span>
                    <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div style={{ display: 'flex', minHeight: '100vh', justifyContent: 'center', alignItems: 'center', backgroundColor: '#FDFBF7', fontFamily: 'var(--font-body)', padding: '20px' }}>
                <div style={{ maxWidth: '440px', width: '100%', textAlign: 'center', background: '#fff', border: '1px solid var(--gray-light)', padding: '40px 30px', borderRadius: '16px', boxShadow: 'var(--shadow)' }}>
                    <span style={{ fontSize: '48px', display: 'block', marginBottom: '20px' }}>⚠️</span>
                    <h3 style={{ fontSize: '20px', fontWeight: 800, fontFamily: 'var(--font-heading)', color: 'var(--secondary)', marginBottom: '10px' }}>Access Blocked</h3>
                    <p style={{ color: 'var(--gray)', fontSize: '14px', lineHeight: 1.5, marginBottom: '25px' }}>{error}</p>
                    <a href="/" className="btn-action btn-action-outline" style={{ display: 'inline-block', textDecoration: 'none' }}>Go to Homepage</a>
                </div>
            </div>
        );
    }

    // Calculations
    const completedCount = sessions.reduce((acc, s) => acc + (s.sessions_count || 1), 0);
    const plannedCount = patient ? patient.planned_sessions : 10;
    const progressPercent = Math.min(Math.round((completedCount / plannedCount) * 100), 100);

    const paidSessions = sessions.filter(s => s.status === 'Paid');
    const totalCollected = paidSessions.reduce((acc, s) => acc + Number(s.fee_amount || 0), 0);
    const pendingSessions = sessions.filter(s => s.status !== 'Paid');
    const outstandingDue = pendingSessions.reduce((acc, s) => acc + Number(s.fee_amount || 0), 0);

    return (
        <div style={{ backgroundColor: '#FDFBF7', minHeight: '100vh', fontFamily: 'var(--font-body)', padding: '30px 15px' }}>
            <div style={{ maxWidth: '800px', margin: '0 auto' }}>
                
                {/* HEADER LOGO */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <img src="/dashboard/images/logo_icon.png" alt="Physiyoga Icon" style={{ height: '38px', width: 'auto' }} />
                        <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                            <span style={{ color: 'var(--secondary)', fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 800, letterSpacing: '0.3px', lineHeight: 1.2 }}>Physiyoga</span>
                            <span style={{ color: 'var(--gray)', fontFamily: 'var(--font-heading)', fontSize: '9px', fontWeight: 600, letterSpacing: '0.3px', lineHeight: 1.2 }}>
                                Movement is <span style={{ color: 'var(--primary)' }}>Medicine</span>
                            </span>
                        </div>
                    </div>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--primary)', backgroundColor: 'rgba(255, 149, 0, 0.08)', padding: '5px 12px', borderRadius: '20px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Patient Portal
                    </span>
                </div>

                {/* GREETING CARD */}
                <div style={{ background: 'linear-gradient(135deg, var(--secondary) 0%, #1e293b 100%)', color: '#fff', borderRadius: '16px', padding: '35px', marginBottom: '30px', boxShadow: '0 10px 25px -5px rgba(15,23,42,0.3)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
                    <div>
                        <span style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '1px', textTransform: 'uppercase', color: 'var(--primary)' }}>Rehab Journey Summary</span>
                        <h1 style={{ fontSize: '32px', fontWeight: 800, fontFamily: 'var(--font-heading)', marginTop: '8px' }}>Welcome, {patient?.patient_name}</h1>
                        <p style={{ color: '#94a3b8', fontSize: '14px', marginTop: '6px' }}>Recovery course initiated on {patient?.start_date ? new Date(patient.start_date).toLocaleDateString('default', { day: 'numeric', month: 'short', year: 'numeric' }) : 'N/A'}</p>
                    </div>

                    {/* Circular SVG Progress */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div style={{ position: 'relative', width: '80px', height: '80px' }}>
                            <svg width="100%" height="100%" viewBox="0 0 36 36">
                                <path stroke="rgba(255,255,255,0.08)" strokeWidth="3" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                                <path stroke="var(--primary)" strokeWidth="3.2" strokeDasharray={`${progressPercent}, 100`} strokeLinecap="round" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                            </svg>
                            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '16px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
                                {progressPercent}%
                            </div>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontSize: '18px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>{completedCount} / {plannedCount}</span>
                            <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 500 }}>Sessions Logged</span>
                        </div>
                    </div>
                </div>

                {/* SYMPTOMS & HEALERS CARE CARD */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', marginBottom: '30px' }}>
                    
                    {/* Diagnostic intake logs */}
                    <div className="admin-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column' }}>
                        <h3 style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-heading)', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '10px', marginBottom: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>📋</span> Clinical Presentation
                        </h3>
                        <label style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gray)', textTransform: 'uppercase', display: 'block', marginBottom: '5px' }}>Primary Complaint</label>
                        <p style={{ fontSize: '14px', color: 'var(--secondary)', lineHeight: 1.5, marginBottom: '20px' }}>
                            {intake?.primary_complaint || "Rehabilitation assessment logs successfully loaded."}
                        </p>
                        
                        <label style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gray)', textTransform: 'uppercase', display: 'block', marginBottom: '8px' }}>Diagnostic Pain Severity Index</label>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                            <div style={{ width: '45px', height: '45px', borderRadius: '50%', backgroundColor: 'rgba(239, 68, 68, 0.08)', display: 'flex', justifyContent: 'center', alignItems: 'center', color: '#ef4444', fontSize: '20px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>
                                {latestPain ?? intake?.pain_scale ?? 'N/A'}
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--secondary)' }}>Pain Score (0 to 10)</span>
                                <span style={{ fontSize: '11px', color: 'var(--gray)' }}>
                                    {latestPain !== null ? `Latest clinical check-in (Intake: ${intake?.pain_scale ?? 'N/A'}/10)` : 'Reported during intake check-in'}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Care note from Swetha — Live Personalized HEP */}
                    <div className="admin-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column' }}>
                        <h3 style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-heading)', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '10px', marginBottom: '15px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>🏃</span> Your Home Exercise Plan (HEP)
                        </h3>
                        {hepPlans.length === 0 ? (
                            <p style={{ fontSize: '13px', color: 'var(--gray)', lineHeight: 1.6 }}>
                                Your personalized home exercise protocol will appear here once assigned by your physiotherapist after clinical assessment.
                            </p>
                        ) : (
                            <ul style={{ paddingLeft: '18px', fontSize: '13px', color: 'var(--gray-600)', lineHeight: '1.7', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                {hepPlans.map(ex => (
                                    <li key={ex.id}>
                                        <strong>{ex.exercise_name}:</strong> <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{ex.dosage}</span>
                                        {ex.instructions ? ` — ${ex.instructions}` : ''}
                                        {ex.video_url && (
                                            <div>
                                                <a href={ex.video_url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '12px', color: '#2563eb', fontWeight: 600 }}>
                                                    ▶ Watch Guided Demo
                                                </a>
                                            </div>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                        <div style={{ marginTop: 'auto', paddingTop: '15px', display: 'flex', alignItems: 'center', gap: '10px', borderTop: '1px solid rgba(15,23,42,0.04)' }}>
                            <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'var(--primary)', color: '#fff', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '11px', fontWeight: 700 }}>S</div>
                            <span style={{ fontSize: '11px', color: 'var(--gray)', fontWeight: 600 }}>Assigned by {patient?.assigned_clinician || 'Dr. Swetha R. M. (PT)'}</span>
                        </div>
                    </div>
                </div>

                {/* SESSIONS & BILLING LOG */}
                <div className="admin-card" style={{ padding: '25px' }}>
                    <h3 style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-heading)', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '12px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>💳</span> Treatment Session Log & Invoices
                    </h3>

                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                            <thead>
                                <tr style={{ borderBottom: '1.5px solid var(--gray-light)', color: 'var(--gray)' }}>
                                    <th style={{ padding: '12px 10px', fontWeight: 700 }}>Date</th>
                                    <th style={{ padding: '12px 10px', fontWeight: 700 }}>Therapy Type</th>
                                    <th style={{ padding: '12px 10px', fontWeight: 700 }}>Sessions Logged</th>
                                    <th style={{ padding: '12px 10px', fontWeight: 700 }}>Total Fee</th>
                                    <th style={{ padding: '12px 10px', fontWeight: 700 }}>Status</th>
                                    <th style={{ padding: '12px 10px', fontWeight: 700, textAlign: 'right' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {sessions.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" style={{ padding: '30px 10px', textAlign: 'center', color: 'var(--gray)' }}>
                                            No billing session records logged yet.
                                        </td>
                                    </tr>
                                ) : (
                                    sessions.map((s, idx) => (
                                        <tr key={s.id || idx} style={{ borderBottom: '1px solid rgba(15,23,42,0.04)' }}>
                                            <td style={{ padding: '14px 10px', fontWeight: 600 }}>{s.session_date}</td>
                                            <td style={{ padding: '14px 10px' }}>{s.therapy_type}</td>
                                            <td style={{ padding: '14px 10px', fontWeight: 600 }}>{s.sessions_count}</td>
                                            <td style={{ padding: '14px 10px', fontWeight: 700 }}>₹{Number(s.fee_amount || 0).toLocaleString('en-IN')}</td>
                                            <td style={{ padding: '14px 10px' }}>
                                                <span style={{ fontSize: '10px', fontWeight: 700, padding: '4px 10px', borderRadius: '12px', color: s.status === 'Paid' ? '#10B981' : '#F59E0B', backgroundColor: s.status === 'Paid' ? 'rgba(16,185,129,0.08)' : 'rgba(245,158,11,0.08)' }}>
                                                    {s.status}
                                                </span>
                                            </td>
                                            <td style={{ padding: '14px 10px', textAlign: 'right' }}>
                                                <button className="btn-action btn-action-outline" style={{ fontSize: '11px', padding: '5px 10px', height: 'auto' }} onClick={() => setSelectedReceipt(s)}>
                                                    View Receipt
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Financial summary blocks */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '30px', marginTop: '25px', borderTop: '1px solid var(--gray-light)', paddingTop: '20px', flexWrap: 'wrap' }}>
                        <div style={{ textAlign: 'right' }}>
                            <span style={{ fontSize: '11px', color: 'var(--gray)', fontWeight: 600 }}>Total Settled</span>
                            <h4 style={{ fontSize: '18px', fontWeight: 800, color: '#10B981', fontFamily: 'var(--font-heading)', marginTop: '4px' }}>₹{totalCollected.toLocaleString()}</h4>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                            <span style={{ fontSize: '11px', color: 'var(--gray)', fontWeight: 600 }}>Outstanding Balance</span>
                            <h4 style={{ fontSize: '18px', fontWeight: 800, color: '#EF4444', fontFamily: 'var(--font-heading)', marginTop: '4px' }}>₹{outstandingDue.toLocaleString()}</h4>
                        </div>
                    </div>
                </div>

            </div>

            {/* RECEIPT VIEW MODAL */}
            {selectedReceipt && (() => {
                const subTotal = Number(selectedReceipt.fee_amount || 0);
                const cgst = subTotal * 0.09;
                const sgst = subTotal * 0.09;
                const grandTotal = subTotal + cgst + sgst;
                const fmt = (v) => Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                return (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 100, padding: '20px' }}>
                    <div style={{ backgroundColor: '#fff', borderRadius: '16px', maxWidth: '460px', width: '100%', padding: '28px', border: '1px solid var(--gray-light)', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', position: 'relative' }} id="printable-receipt">
                        <button className="no-print" style={{ position: 'absolute', top: '15px', right: '15px', border: 'none', background: 'none', fontSize: '18px', cursor: 'pointer', color: 'var(--gray)' }} onClick={() => setSelectedReceipt(null)}>✕</button>
                        
                        <div style={{ textAlign: 'center', marginBottom: '18px' }}>
                            <img src="/dashboard/images/logo_icon.png" alt="Physiyoga Logo" style={{ height: '42px', marginBottom: '8px' }} />
                            <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '20px', fontWeight: 800, color: 'var(--secondary)' }}>PHYSIYOGA TAX INVOICE</h3>
                            <p style={{ fontSize: '10.5px', color: 'var(--gray)', marginTop: '4px', lineHeight: 1.45 }}>
                                No 9, First Floor, Bharath Housing Society, 60 Feet Road,<br />
                                Thurahalli Rd, Near Gubbalala Lake, Bengaluru, Karnataka 560061<br />
                                Ph: +91 9606044310 | dr.swetha@physiyoga.in
                            </p>
                            <div style={{ display: 'inline-block', marginTop: '6px', fontSize: '11px', fontWeight: 700, color: 'var(--secondary)', background: '#fff7ed', border: '1px solid #fed7aa', padding: '2px 8px', borderRadius: '4px' }}>
                                GSTIN: 29PXXPS1750Q1ZS
                            </div>
                        </div>

                        <div style={{ borderTop: '2px dashed var(--gray-light)', borderBottom: '2px dashed var(--gray-light)', padding: '14px 0', margin: '14px 0', fontSize: '13px', color: 'var(--secondary)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                                <span style={{ color: 'var(--gray)' }}>Bill No:</span>
                                <span style={{ fontWeight: 700 }}>PY-{selectedReceipt.id}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                                <span style={{ color: 'var(--gray)' }}>Patient Name:</span>
                                <span style={{ fontWeight: 600 }}>{selectedReceipt.patient_name}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                                <span style={{ color: 'var(--gray)' }}>Date:</span>
                                <span style={{ fontWeight: 600 }}>{selectedReceipt.session_date}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: 'var(--gray)' }}>Therapy Session:</span>
                                <span style={{ fontWeight: 600 }}>{selectedReceipt.therapy_type} ({selectedReceipt.sessions_count} sessions)</span>
                            </div>
                        </div>

                        <div style={{ fontSize: '12.5px', color: 'var(--secondary)', marginBottom: '18px', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: 'var(--gray)' }}>Taxable Subtotal:</span>
                                <span style={{ fontWeight: 600 }}>₹{fmt(subTotal)}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: 'var(--gray)' }}>CGST (9%):</span>
                                <span style={{ fontWeight: 600 }}>₹{fmt(cgst)}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ color: 'var(--gray)' }}>SGST (9%):</span>
                                <span style={{ fontWeight: 600 }}>₹{fmt(sgst)}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--gray-light)', paddingTop: '8px', marginTop: '4px' }}>
                                <span style={{ fontWeight: 800, fontSize: '15px' }}>Grand Total (incl. GST):</span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <span style={{ fontSize: '19px', fontWeight: 800, fontFamily: 'var(--font-heading)' }}>₹{fmt(grandTotal)}</span>
                                    <span style={{ fontSize: '10px', fontWeight: 700, padding: '3px 9px', borderRadius: '12px', color: selectedReceipt.status === 'Paid' ? '#10B981' : '#F59E0B', backgroundColor: selectedReceipt.status === 'Paid' ? 'rgba(16,185,129,0.08)' : 'rgba(245,158,11,0.08)' }}>
                                        {selectedReceipt.status}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div style={{ display: 'flex', gap: '15px' }} className="no-print">
                            <button className="btn-action btn-action-outline" style={{ flex: 1 }} onClick={() => window.print()}>Print Receipt</button>
                            <button className="btn-action btn-action-primary" style={{ flex: 1 }} onClick={() => setSelectedReceipt(null)}>Close</button>
                        </div>
                    </div>
                </div>
                );
            })()}
        </div>
    );
}
