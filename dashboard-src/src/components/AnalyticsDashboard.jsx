import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { fetchClinicSettings } from '../utils/clinicSettings';
import { sendAppointmentReminder, sendPaymentReminder, openWhatsApp } from '../utils/whatsapp';

export default function AnalyticsDashboard({ onNavigateTab, onOpenPatient }) {
    const [stats, setStats] = useState({
        totalRevenue: 0,
        pendingBalance: 0,
        registeredPatients: 0,
        completedSessions: 0,
        newLeadsCount: 0
    });
    const [monthlyRevenue, setMonthlyRevenue] = useState([]);
    const [therapyShare, setTherapyShare] = useState([]);
    const [referralShare, setReferralShare] = useState([]);
    const [todayAppointments, setTodayAppointments] = useState([]);
    const [dropOffAlerts, setDropOffAlerts] = useState([]);
    const [renewalAlerts, setRenewalAlerts] = useState([]);
    const [overdueBalances, setOverdueBalances] = useState([]);
    const [clinicSettings, setClinicSettings] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function fetchAnalytics() {
            setLoading(true);
            try {
                const settings = await fetchClinicSettings();
                setClinicSettings(settings);

                if (!supabase) {
                    setLoading(false);
                    return;
                }

                const todayStr = new Date().toISOString().split('T')[0];

                const [
                    { data: patients = [] },
                    { data: sessions = [] },
                    { data: appointments = [] },
                    { data: leads = [] }
                ] = await Promise.all([
                    supabase.from('billing_patients').select('*'),
                    supabase.from('patient_sessions').select('*'),
                    supabase.from('clinic_appointments').select('*').eq('appointment_date', todayStr).order('appointment_time', { ascending: true }),
                    supabase.from('clinic_leads').select('id, stage, referral_source')
                ]);

                const pList = patients || [];
                const sList = sessions || [];
                const aList = appointments || [];
                const lList = leads || [];

                // Map patients by name for quick phone/status lookup
                const patientMap = {};
                const refCounts = {};
                pList.forEach(p => {
                    patientMap[p.patient_name] = p;
                    const src = p.referral_source || 'Walk-in / Direct';
                    refCounts[src] = (refCounts[src] || 0) + 1;
                });

                // Financial & Session Aggregations (fee_amount is TOTAL fee for the row)
                let collected = 0;
                let pending = 0;
                let sessionCount = 0;
                const monthlyMap = {};
                const therapyMap = {};
                const perPatient = {};

                sList.forEach(session => {
                    const amount = Number(session.fee_amount || 0);
                    const count = Number(session.sessions_count || 1);
                    sessionCount += count;

                    if (session.status === 'Paid') {
                        collected += amount;
                    } else {
                        pending += amount;
                    }

                    if (session.session_date) {
                        const parts = session.session_date.split('-');
                        if (parts.length >= 2) {
                            const ym = `${parts[0]}-${parts[1]}`;
                            monthlyMap[ym] = (monthlyMap[ym] || 0) + (session.status === 'Paid' ? amount : 0);
                        }
                    }

                    const type = session.therapy_type || 'General PT';
                    therapyMap[type] = (therapyMap[type] || 0) + count;

                    if (!perPatient[session.patient_name]) {
                        perPatient[session.patient_name] = {
                            sessions: 0,
                            lastDate: null,
                            pendingAmount: 0,
                            oldestPendingDate: null
                        };
                    }
                    const agg = perPatient[session.patient_name];
                    agg.sessions += count;
                    if (session.session_date && (!agg.lastDate || session.session_date > agg.lastDate)) {
                        agg.lastDate = session.session_date;
                    }
                    if (session.status !== 'Paid') {
                        agg.pendingAmount += amount;
                        if (session.session_date && (!agg.oldestPendingDate || session.session_date < agg.oldestPendingDate)) {
                            agg.oldestPendingDate = session.session_date;
                        }
                    }
                });

                // Build retention & action alerts
                const nowMs = Date.now();
                const dayMs = 86400000;
                const dropOffs = [];
                const renewals = [];
                const overdues = [];

                pList.forEach(p => {
                    const agg = perPatient[p.patient_name] || { sessions: 0, lastDate: p.start_date, pendingAmount: 0, oldestPendingDate: null };
                    const planned = Number(p.planned_sessions || 10);
                    const status = p.status || 'Active';

                    if (status === 'Active' && agg.sessions < planned && agg.lastDate) {
                        const daysSince = Math.floor((nowMs - new Date(agg.lastDate).getTime()) / dayMs);
                        if (daysSince >= 10) {
                            dropOffs.push({
                                name: p.patient_name,
                                phone: p.phone_number,
                                daysSince,
                                progress: `${agg.sessions}/${planned}`
                            });
                        }
                    }

                    if (status === 'Active' && planned > 0 && agg.sessions >= Math.ceil(planned * 0.8)) {
                        renewals.push({
                            name: p.patient_name,
                            phone: p.phone_number,
                            done: agg.sessions,
                            planned
                        });
                    }

                    if (agg.pendingAmount > 0) {
                        const daysPending = agg.oldestPendingDate
                            ? Math.floor((nowMs - new Date(agg.oldestPendingDate).getTime()) / dayMs)
                            : 0;
                        if (daysPending >= 7 || agg.pendingAmount > 0) {
                            overdues.push({
                                name: p.patient_name,
                                phone: p.phone_number,
                                amount: agg.pendingAmount,
                                daysPending
                            });
                        }
                    }
                });

                // Also catch pending sessions for patients not in billing_patients
                Object.entries(perPatient).forEach(([name, agg]) => {
                    if (!patientMap[name] && agg.pendingAmount > 0) {
                        overdues.push({ name, phone: '', amount: agg.pendingAmount, daysPending: 0 });
                    }
                });

                setTodayAppointments(aList.map(app => ({
                    ...app,
                    phone_number: app.phone_number || patientMap[app.patient_name]?.phone_number || ''
                })));
                setDropOffAlerts(dropOffs.sort((a, b) => b.daysSince - a.daysSince).slice(0, 6));
                setRenewalAlerts(renewals.slice(0, 6));
                setOverdueBalances(overdues.sort((a, b) => b.amount - a.amount).slice(0, 6));

                const newLeadsCount = lList.filter(l => l.stage === 'New').length;
                setStats({
                    totalRevenue: collected,
                    pendingBalance: pending,
                    registeredPatients: pList.length,
                    completedSessions: sessionCount,
                    newLeadsCount
                });

                const sortedMonths = Object.keys(monthlyMap).sort();
                const chartMonths = sortedMonths.slice(-6).map(ym => {
                    const [y, m] = ym.split('-');
                    const d = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
                    return { month: d.toLocaleString('default', { month: 'short' }), amount: monthlyMap[ym] };
                });
                setMonthlyRevenue(chartMonths);

                setTherapyShare(Object.keys(therapyMap).map(type => ({ name: type, value: therapyMap[type] })));
                setReferralShare(
                    Object.keys(refCounts)
                        .map(src => ({ name: src, count: refCounts[src] }))
                        .sort((a, b) => b.count - a.count)
                );
            } catch (err) {
                console.error('Analytics load error:', err);
            } finally {
                setLoading(false);
            }
        }

        fetchAnalytics();
    }, []);

    // Chart SVG calculations
    const maxRevenue = Math.max(...monthlyRevenue.map(d => d.amount), 1000);
    const chartHeight = 160;
    const chartWidth = 500;
    const points = monthlyRevenue.map((d, index) => {
        const ratio = monthlyRevenue.length > 1 ? index / (monthlyRevenue.length - 1) : 0.5;
        const x = ratio * (chartWidth - 40) + 20;
        const y = chartHeight - (d.amount / maxRevenue) * (chartHeight - 40) - 20;
        return { x, y, label: d.month, value: d.amount };
    });

    const pathData = points.reduce((acc, p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`), '');
    const areaData = points.length > 1
        ? `${pathData} L ${points[points.length - 1].x} ${chartHeight - 20} L ${points[0].x} ${chartHeight - 20} Z`
        : '';

    const donutTotal = therapyShare.reduce((acc, item) => acc + item.value, 0) || 1;
    let cumulativePercent = 0;
    const donutColors = ['#FF9500', '#14B8A6', '#3B82F6', '#8B5CF6', '#EC4899', '#10B981'];

    return (
        <div>
            <div className="section-header">
                <div className="section-title">
                    <h1>Clinic Command Center</h1>
                    <p>Live collections, today&apos;s appointments, retention alerts, and patient growth metrics.</p>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    {stats.newLeadsCount > 0 && onNavigateTab && (
                        <button type="button" className="btn-action btn-action-primary" onClick={() => onNavigateTab('leads')}>
                            🎯 {stats.newLeadsCount} New Lead{stats.newLeadsCount > 1 ? 's' : ''}
                        </button>
                    )}
                    {onNavigateTab && (
                        <button type="button" className="btn-action btn-action-outline" onClick={() => onNavigateTab('scheduler')}>
                            📅 Open Calendar
                        </button>
                    )}
                </div>
            </div>

            {/* TOP METRIC CARDS */}
            <div className="stats-grid">
                <div className="stat-card" style={{ position: 'relative' }}>
                    <span style={{ fontSize: '22px', position: 'absolute', top: '16px', right: '16px' }}>💰</span>
                    <div className="stat-label">Total Collections</div>
                    <div className="stat-value">₹{stats.totalRevenue.toLocaleString('en-IN')}</div>
                    <div style={{ fontSize: '11px', color: 'var(--gray)', marginTop: '6px' }}>Paid sessions collected</div>
                </div>
                <div className="stat-card" style={{ position: 'relative' }}>
                    <span style={{ fontSize: '22px', position: 'absolute', top: '16px', right: '16px' }}>⏳</span>
                    <div className="stat-label">Pending Balances</div>
                    <div className="stat-value" style={{ color: stats.pendingBalance > 0 ? '#ef4444' : '#15803d' }}>
                        ₹{stats.pendingBalance.toLocaleString('en-IN')}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--gray)', marginTop: '6px' }}>Unpaid session dues</div>
                </div>
                <div className="stat-card" style={{ position: 'relative' }}>
                    <span style={{ fontSize: '22px', position: 'absolute', top: '16px', right: '16px' }}>👥</span>
                    <div className="stat-label">Active Patients</div>
                    <div className="stat-value" style={{ color: 'var(--secondary)' }}>{stats.registeredPatients}</div>
                    <div style={{ fontSize: '11px', color: 'var(--gray)', marginTop: '6px' }}>Registered in CRM</div>
                </div>
                <div className="stat-card" style={{ position: 'relative' }}>
                    <span style={{ fontSize: '22px', position: 'absolute', top: '16px', right: '16px' }}>⚡</span>
                    <div className="stat-label">Sessions Completed</div>
                    <div className="stat-value teal">{stats.completedSessions}</div>
                    <div style={{ fontSize: '11px', color: 'var(--gray)', marginTop: '6px' }}>Total treatments logged</div>
                </div>
            </div>

            {/* TODAY'S ACTION CENTER */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '20px', marginBottom: '30px' }}>
                {/* Today's Schedule */}
                <div className="admin-card" style={{ marginBottom: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--gray-light)', paddingBottom: '10px', marginBottom: '14px' }}>
                        <h3 style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-heading)' }}>📅 Today&apos;s Schedule</h3>
                        <span className="file-badge badge-teal">{todayAppointments.length} booked</span>
                    </div>
                    {loading ? (
                        <p style={{ fontSize: '13px', color: 'var(--gray)' }}>Loading schedule...</p>
                    ) : todayAppointments.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '18px 10px', color: 'var(--gray)', fontSize: '13px' }}>
                            No appointments scheduled for today yet.
                            {onNavigateTab && (
                                <div style={{ marginTop: '10px' }}>
                                    <button type="button" className="btn-action btn-action-outline" style={{ fontSize: '12px', padding: '6px 12px' }} onClick={() => onNavigateTab('scheduler')}>
                                        + Book Slot
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {todayAppointments.map(app => (
                                <div key={app.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px 12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid var(--gray-light)' }}>
                                    <div>
                                        <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--secondary)' }}>
                                            {app.appointment_time} —{' '}
                                            <span
                                                style={{ cursor: onOpenPatient ? 'pointer' : 'default', textDecoration: onOpenPatient ? 'underline' : 'none' }}
                                                onClick={() => onOpenPatient && onOpenPatient(app.patient_name)}
                                            >
                                                {app.patient_name}
                                            </span>
                                        </div>
                                        <div style={{ fontSize: '11.5px', color: 'var(--gray)' }}>
                                            {app.clinician_name || 'Dr. Swetha R. M. (PT)'} {app.status ? `• ${app.status}` : ''}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        title="Send WhatsApp Reminder"
                                        className="btn-action"
                                        style={{ padding: '5px 9px', fontSize: '11.5px', background: '#dcfce7', color: '#15803d' }}
                                        onClick={() => sendAppointmentReminder({
                                            phone: app.phone_number,
                                            name: app.patient_name,
                                            date: app.appointment_date,
                                            time: app.appointment_time,
                                            clinician: app.clinician_name,
                                            templates: clinicSettings?.whatsapp_templates
                                        })}
                                    >
                                        💬 Remind
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Retention & Follow-Up Alerts */}
                <div className="admin-card" style={{ marginBottom: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--gray-light)', paddingBottom: '10px', marginBottom: '14px' }}>
                        <h3 style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-heading)' }}>🔔 Retention &amp; Due Alerts</h3>
                        <span className="file-badge badge-gold">{dropOffAlerts.length + renewalAlerts.length + overdueBalances.length} items</span>
                    </div>

                    {loading ? (
                        <p style={{ fontSize: '13px', color: 'var(--gray)' }}>Checking patient alerts...</p>
                    ) : (dropOffAlerts.length === 0 && renewalAlerts.length === 0 && overdueBalances.length === 0) ? (
                        <p style={{ fontSize: '13px', color: '#15803d', padding: '18px 6px', textAlign: 'center' }}>
                            ✅ All active patients are on track with zero pending dues!
                        </p>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '240px', overflowY: 'auto' }}>
                            {overdueBalances.map((item, idx) => (
                                <div key={`due-${idx}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '8px 10px', background: '#fef2f2', borderRadius: '8px', border: '1px solid #fecaca', fontSize: '12.5px' }}>
                                    <div>
                                        <strong style={{ color: '#991b1b', cursor: onOpenPatient ? 'pointer' : 'default' }} onClick={() => onOpenPatient && onOpenPatient(item.name)}>
                                            {item.name}
                                        </strong>
                                        <div style={{ fontSize: '11px', color: '#b91c1c' }}>Pending balance: ₹{item.amount.toLocaleString('en-IN')}</div>
                                    </div>
                                    {item.phone && (
                                        <button
                                            type="button"
                                            className="btn-action"
                                            style={{ padding: '4px 8px', fontSize: '11px', background: '#ffffff', color: '#b91c1c', border: '1px solid #fca5a5' }}
                                            onClick={() => sendPaymentReminder({
                                                phone: item.phone,
                                                name: item.name,
                                                balance: item.amount,
                                                templates: clinicSettings?.whatsapp_templates
                                            })}
                                        >
                                            💬 Remind
                                        </button>
                                    )}
                                </div>
                            ))}

                            {renewalAlerts.map((item, idx) => (
                                <div key={`ren-${idx}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '8px 10px', background: '#fffbeb', borderRadius: '8px', border: '1px solid #fde68a', fontSize: '12.5px' }}>
                                    <div>
                                        <strong style={{ color: '#92400e', cursor: onOpenPatient ? 'pointer' : 'default' }} onClick={() => onOpenPatient && onOpenPatient(item.name)}>
                                            {item.name}
                                        </strong>
                                        <div style={{ fontSize: '11px', color: '#b45309' }}>Package near completion: {item.done}/{item.planned} sessions</div>
                                    </div>
                                    {onOpenPatient && (
                                        <button type="button" className="btn-action btn-action-outline" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => onOpenPatient(item.name)}>
                                            360°
                                        </button>
                                    )}
                                </div>
                            ))}

                            {dropOffAlerts.map((item, idx) => (
                                <div key={`drop-${idx}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', padding: '8px 10px', background: '#f0f9ff', borderRadius: '8px', border: '1px solid #bae6fd', fontSize: '12.5px' }}>
                                    <div>
                                        <strong style={{ color: '#075985', cursor: onOpenPatient ? 'pointer' : 'default' }} onClick={() => onOpenPatient && onOpenPatient(item.name)}>
                                            {item.name}
                                        </strong>
                                        <div style={{ fontSize: '11px', color: '#0369a1' }}>No visit in {item.daysSince} days ({item.progress} done)</div>
                                    </div>
                                    {item.phone && (
                                        <button
                                            type="button"
                                            className="btn-action"
                                            style={{ padding: '4px 8px', fontSize: '11px', background: '#e0f2fe', color: '#0369a1' }}
                                            onClick={() => openWhatsApp(item.phone, `Hi ${item.name}, checking in from Physiyoga Clinic! How are you feeling? Let us know when you'd like to book your next session.`)}
                                        >
                                            💬 Check-in
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* CHARTS LAYER */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', marginBottom: '24px' }}>
                {/* REVENUE TIMELINE CHART */}
                <div className="admin-card" style={{ display: 'flex', flexDirection: 'column', marginBottom: 0 }}>
                    <h3 style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-heading)', marginBottom: '20px', borderBottom: '1px solid var(--gray-light)', paddingBottom: '10px' }}>
                        Collection Revenue Trend (INR)
                    </h3>
                    <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '180px' }}>
                        {loading ? (
                            <div style={{ color: 'var(--gray)', fontSize: '13px' }}>Aggregating transaction history...</div>
                        ) : points.length === 0 ? (
                            <div style={{ color: 'var(--gray)', fontSize: '13px' }}>No paid sessions logged yet.</div>
                        ) : (
                            <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} width="100%" height="100%" style={{ overflow: 'visible' }}>
                                {areaData && <path d={areaData} fill="rgba(255, 149, 0, 0.08)" />}
                                {pathData && points.length > 1 && <path d={pathData} fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" />}
                                {points.map((p, i) => (
                                    <g key={i}>
                                        <line x1={p.x} y1={chartHeight - 20} x2={p.x} y2={p.y} stroke="rgba(15, 23, 42, 0.05)" strokeDasharray="3" />
                                        <circle cx={p.x} cy={p.y} r="5" fill="var(--primary)" stroke="#fff" strokeWidth="2" />
                                        <text x={p.x} y={p.y - 12} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--secondary)">
                                            ₹{p.value >= 1000 ? `${(p.value / 1000).toFixed(1)}k` : p.value}
                                        </text>
                                        <text x={p.x} y={chartHeight - 4} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--gray)">
                                            {p.label}
                                        </text>
                                    </g>
                                ))}
                            </svg>
                        )}
                    </div>
                </div>

                {/* THERAPY DISTRIBUTION DONUT CHART */}
                <div className="admin-card" style={{ display: 'flex', flexDirection: 'column', marginBottom: 0 }}>
                    <h3 style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-heading)', marginBottom: '20px', borderBottom: '1px solid var(--gray-light)', paddingBottom: '10px' }}>
                        Therapy Volume Share
                    </h3>
                    {therapyShare.length === 0 ? (
                        <div style={{ color: 'var(--gray)', fontSize: '13px', textAlign: 'center', padding: '40px 0' }}>No therapy sessions logged yet.</div>
                    ) : (
                        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '24px', minHeight: '180px', flexWrap: 'wrap', justifyContent: 'center' }}>
                            <div style={{ position: 'relative', width: '130px', height: '130px' }}>
                                <svg width="100%" height="100%" viewBox="0 0 42 42">
                                    <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="var(--gray-light)" strokeWidth="4.5" />
                                    {therapyShare.map((item, idx) => {
                                        const percent = (item.value / donutTotal) * 100;
                                        const dashArray = `${percent} ${100 - percent}`;
                                        const dashOffset = 100 - cumulativePercent + 25;
                                        cumulativePercent += percent;
                                        return (
                                            <circle
                                                key={idx}
                                                cx="21"
                                                cy="21"
                                                r="15.915"
                                                fill="transparent"
                                                stroke={donutColors[idx % donutColors.length]}
                                                strokeWidth="4.8"
                                                strokeDasharray={dashArray}
                                                strokeDashoffset={dashOffset}
                                            />
                                        );
                                    })}
                                </svg>
                                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                                    <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--gray)' }}>Sessions</span>
                                    <span style={{ fontSize: '18px', fontWeight: 800, color: 'var(--secondary)' }}>{donutTotal}</span>
                                </div>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '150px' }}>
                                {therapyShare.map((item, idx) => {
                                    const percent = Math.round((item.value / donutTotal) * 100);
                                    return (
                                        <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', fontSize: '12px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: donutColors[idx % donutColors.length] }}></span>
                                                <span style={{ fontWeight: 600, color: 'var(--secondary)' }}>{item.name}</span>
                                            </div>
                                            <span style={{ color: 'var(--gray)', fontWeight: 500 }}>{item.value} ({percent}%)</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* REFERRAL SOURCES */}
            {referralShare.length > 0 && (
                <div className="admin-card">
                    <h3 style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-heading)', marginBottom: '14px', borderBottom: '1px solid var(--gray-light)', paddingBottom: '10px' }}>
                        Patient Referral Sources
                    </h3>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                        {referralShare.map((r, idx) => (
                            <div key={idx} style={{ background: '#f8fafc', border: '1px solid var(--gray-light)', borderRadius: '8px', padding: '8px 14px', fontSize: '13px' }}>
                                <strong style={{ color: 'var(--secondary)' }}>{r.name}:</strong>{' '}
                                <span style={{ color: 'var(--primary)', fontWeight: 700 }}>{r.count}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
