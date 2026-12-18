import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabase';
import { DEFAULT_CLINIC_SETTINGS, fetchClinicSettings } from '../utils/clinicSettings';
import { sendAppointmentReminder } from '../utils/whatsapp';

const APPOINTMENT_STATUSES = ['Scheduled', 'Completed', 'No-Show', 'Cancelled'];

export default function SchedulerAndNotes({ onOpenPatient }) {
    const [patients, setPatients] = useState([]);
    const [appointments, setAppointments] = useState([]);
    const [soapNotes, setSoapNotes] = useState([]);
    const [settings, setSettings] = useState(DEFAULT_CLINIC_SETTINGS);

    // Active sub-workstation tab: 'calendar' or 'notes'
    const [subTab, setSubTab] = useState('calendar');

    // Selected patient for SOAP notes
    const [selectedPatient, setSelectedPatient] = useState('');

    // Calendar state
    const [currentDate, setCurrentDate] = useState(new Date());
    const [isBookModalOpen, setIsBookModalOpen] = useState(false);
    const [selectedCalDate, setSelectedCalDate] = useState('');
    const [bookingPatient, setBookingPatient] = useState('');
    const [appTime, setAppTime] = useState('10:00');
    const [appClinician, setAppClinician] = useState('Dr. Swetha R. M. (PT)');
    const [appNotes, setAppNotes] = useState('');

    // Lead states
    const [isNewLead, setIsNewLead] = useState(false);
    const [newLeadName, setNewLeadName] = useState('');
    const [newLeadPhone, setNewLeadPhone] = useState('');

    // Appointment detail modal & quick check-in billing
    const [selectedApp, setSelectedApp] = useState(null);
    const [showQuickBill, setShowQuickBill] = useState(false);
    const [quickFee, setQuickFee] = useState('1000');
    const [quickTherapy, setQuickTherapy] = useState('Physiyoga');
    const [quickPayStatus, setQuickPayStatus] = useState('Paid');
    const [quickPayMode, setQuickPayMode] = useState('UPI');

    // SOAP Note form states
    const [soapDate, setSoapDate] = useState(new Date().toISOString().split('T')[0]);
    const [soapPain, setSoapPain] = useState('');
    const [soapClinician, setSoapClinician] = useState('Dr. Swetha R. M. (PT)');
    const [subjective, setSubjective] = useState('');
    const [objective, setObjective] = useState('');
    const [assessment, setAssessment] = useState('');
    const [plan, setPlan] = useState('');

    const loadData = useCallback(async () => {
        try {
            const cfg = await fetchClinicSettings();
            setSettings(cfg);
            const firstClinician = cfg.clinicians?.[0] || 'Dr. Swetha R. M. (PT)';
            setAppClinician(firstClinician);
            setSoapClinician(firstClinician);

            if (!supabase) return;

            const [
                { data: pList },
                { data: aList },
                { data: sList }
            ] = await Promise.all([
                supabase.from('billing_patients').select('patient_name, phone_number').order('patient_name', { ascending: true }),
                supabase.from('clinic_appointments').select('*').order('appointment_date', { ascending: true }),
                supabase.from('clinical_soap_notes').select('*').order('session_date', { ascending: false })
            ]);

            setPatients(pList || []);
            setAppointments(aList || []);
            setSoapNotes(sList || []);
        } catch (err) {
            console.warn('Could not load scheduler data:', err);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const getPatientPhone = (name) => {
        const match = patients.find(p => p.patient_name === name);
        return match?.phone_number || '';
    };

    // Save Appointment
    const handleBookSlot = async (e) => {
        e.preventDefault();
        const finalName = isNewLead ? newLeadName.trim() : bookingPatient;
        if (!finalName || !selectedCalDate || !appTime || !supabase) return;

        const phoneVal = isNewLead ? newLeadPhone.trim() : getPatientPhone(finalName);

        try {
            if (isNewLead) {
                const { data: existing } = await supabase
                    .from('billing_patients')
                    .select('id')
                    .eq('patient_name', finalName)
                    .maybeSingle();

                if (!existing) {
                    await supabase.from('billing_patients').insert([{
                        patient_name: finalName,
                        phone_number: phoneVal || null,
                        start_date: selectedCalDate,
                        planned_sessions: 10,
                        status: 'Active',
                        assigned_clinician: appClinician
                    }]);
                }
            }

            const { error } = await supabase.from('clinic_appointments').insert([{
                patient_name: finalName,
                phone_number: phoneVal || null,
                appointment_date: selectedCalDate,
                appointment_time: appTime,
                status: 'Scheduled',
                clinician_name: appClinician,
                notes: appNotes.trim() || null
            }]);
            if (error) throw error;
            await loadData();
        } catch (err) {
            alert('Failed to book appointment: ' + err.message);
            return;
        }

        setIsBookModalOpen(false);
        setBookingPatient('');
        setNewLeadName('');
        setNewLeadPhone('');
        setAppNotes('');
        setIsNewLead(false);
    };

    const handleUpdateAppStatus = async (appId, newStatus) => {
        if (!supabase) return;
        await supabase.from('clinic_appointments').update({ status: newStatus }).eq('id', appId);
        setSelectedApp(prev => (prev ? { ...prev, status: newStatus } : null));
        await loadData();
    };

    const handleCompleteAndLogSession = async (e) => {
        e.preventDefault();
        if (!selectedApp || !supabase) return;
        try {
            await supabase.from('clinic_appointments').update({ status: 'Completed' }).eq('id', selectedApp.id);
            const { error } = await supabase.from('patient_sessions').insert([{
                patient_name: selectedApp.patient_name,
                therapy_type: quickTherapy,
                sessions_count: 1,
                fee_amount: parseInt(quickFee, 10) || 0,
                status: quickPayStatus,
                payment_mode: quickPayMode,
                clinician_name: selectedApp.clinician_name || appClinician,
                session_date: selectedApp.appointment_date
            }]);
            if (error) throw error;
            setShowQuickBill(false);
            setSelectedApp(null);
            await loadData();
            alert('Appointment marked Completed and session logged in Billing!');
        } catch (err) {
            alert('Failed to log session: ' + err.message);
        }
    };

    // Export .ics for Titan / Google / Apple Calendar
    const handleExportICS = (app) => {
        if (!app) return;
        const title = `Physiyoga Session: ${app.patient_name}`;
        const desc = app.notes || 'Physiyoga clinical rehabilitation session';
        const dateStr = app.appointment_date.replace(/-/g, '');
        const timeStr = app.appointment_time.replace(/:/g, '') + '00';
        const [hours, minutes] = app.appointment_time.split(':').map(Number);
        const endMinutes = minutes + 45;
        const endHours = (hours + Math.floor(endMinutes / 60)) % 24;
        const endTimeStr = `${String(endHours).padStart(2, '0')}${String(endMinutes % 60).padStart(2, '0')}00`;

        const icsContent = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Physiyoga//Clinic Workstation//EN',
            'BEGIN:VEVENT',
            `UID:${app.id || Date.now()}@physiyoga.in`,
            `DTSTAMP:${dateStr}T000000Z`,
            `DTSTART:${dateStr}T${timeStr}`,
            `DTEND:${dateStr}T${endTimeStr}`,
            `SUMMARY:${title}`,
            `DESCRIPTION:${desc}`,
            'END:VEVENT',
            'END:VCALENDAR'
        ].join('\r\n');

        const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `session_${app.patient_name.replace(/\s+/g, '_')}.ics`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleCancelAppointment = async (id) => {
        if (!confirm('Delete this scheduled appointment?')) return;
        if (supabase) {
            await supabase.from('clinic_appointments').delete().eq('id', id);
            await loadData();
        }
        setSelectedApp(null);
        setShowQuickBill(false);
    };

    const handleSaveSoapNote = async (e) => {
        e.preventDefault();
        if (!selectedPatient || !subjective || !objective || !assessment || !plan || !supabase) {
            alert('Please fill out all clinical note sections (S, O, A, P).');
            return;
        }
        try {
            const painVal = soapPain === '' ? null : Math.min(10, Math.max(0, parseInt(soapPain, 10)));
            const { error } = await supabase.from('clinical_soap_notes').insert([{
                patient_name: selectedPatient,
                session_date: soapDate,
                pain_score: painVal,
                clinician_name: soapClinician,
                subjective,
                objective,
                assessment,
                plan
            }]);
            if (error) throw error;
            await loadData();
            setSoapPain('');
            setSubjective('');
            setObjective('');
            setAssessment('');
            setPlan('');
            alert('SOAP Clinical Note successfully logged.');
        } catch (err) {
            alert('Failed to save SOAP note: ' + err.message);
        }
    };

    // Calendar helpers
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startDayIndex = new Date(year, month, 1).getDay();

    const calendarDays = [];
    for (let i = 0; i < startDayIndex; i++) calendarDays.push(null);
    for (let i = 1; i <= daysInMonth; i++) calendarDays.push(i);

    const formatDateString = (dayNum) => {
        if (!dayNum) return '';
        return `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    };

    const pillColor = (status) => {
        if (status === 'Completed') return { bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' };
        if (status === 'No-Show' || status === 'Cancelled') return { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' };
        return { bg: 'rgba(255,149,0,0.08)', color: 'var(--primary)', border: 'rgba(255,149,0,0.25)' };
    };

    const clinicians = settings.clinicians || ['Dr. Swetha R. M. (PT)'];
    const rateCard = settings.rate_card || DEFAULT_CLINIC_SETTINGS.rate_card;

    return (
        <div>
            <div className="section-header">
                <div className="section-title">
                    <h1>Clinician Workstation</h1>
                    <p>Synced appointment calendar, 1-click check-in billing, WhatsApp reminders, and SOAP notes.</p>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button type="button" className={subTab === 'calendar' ? 'btn-action btn-action-primary' : 'btn-action btn-action-outline'} onClick={() => setSubTab('calendar')}>
                        📅 Appointment Calendar
                    </button>
                    <button type="button" className={subTab === 'notes' ? 'btn-action btn-action-primary' : 'btn-action btn-action-outline'} onClick={() => setSubTab('notes')}>
                        📝 SOAP Notes Directory
                    </button>
                </div>
            </div>

            {/* Sub-Workstation 1: CALENDAR VIEW */}
            {subTab === 'calendar' && (
                <div className="admin-card" style={{ padding: '20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
                        <button type="button" className="btn-action btn-action-outline" onClick={() => setCurrentDate(new Date(year, month - 1, 1))}>◀ Previous</button>
                        <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '20px', fontWeight: 800, color: 'var(--secondary)' }}>
                            {monthNames[month]} {year}
                        </h2>
                        <button type="button" className="btn-action btn-action-outline" onClick={() => setCurrentDate(new Date(year, month + 1, 1))}>Next ▶</button>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(95px, 1fr))', border: '1.5px solid var(--gray-light)', borderRadius: '8px', overflow: 'hidden' }}>
                            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(dName => (
                                <div key={dName} style={{ textAlign: 'center', padding: '10px 5px', backgroundColor: 'var(--secondary)', color: '#fff', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase' }}>
                                    {dName}
                                </div>
                            ))}
                            {calendarDays.map((day, idx) => {
                                const dateStr = formatDateString(day);
                                const dayApps = appointments.filter(app => app.appointment_date === dateStr);
                                return (
                                    <div
                                        key={idx}
                                        onClick={() => {
                                            if (day) {
                                                setSelectedCalDate(dateStr);
                                                setIsBookModalOpen(true);
                                            }
                                        }}
                                        style={{
                                            minHeight: '92px',
                                            border: '0.5px solid var(--gray-light)',
                                            padding: '7px',
                                            backgroundColor: day ? '#fff' : '#f8fafc',
                                            cursor: day ? 'pointer' : 'default'
                                        }}
                                    >
                                        {day && <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--secondary)' }}>{day}</span>}
                                        {day && (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '5px' }}>
                                                {dayApps.map(app => {
                                                    const st = pillColor(app.status);
                                                    return (
                                                        <div
                                                            key={app.id}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedApp(app);
                                                                setShowQuickBill(false);
                                                            }}
                                                            style={{
                                                                fontSize: '10px',
                                                                fontWeight: 700,
                                                                backgroundColor: st.bg,
                                                                color: st.color,
                                                                padding: '3px 6px',
                                                                borderRadius: '4px',
                                                                overflow: 'hidden',
                                                                textOverflow: 'ellipsis',
                                                                whiteSpace: 'nowrap',
                                                                border: `1px solid ${st.border}`
                                                            }}
                                                            title={`${app.appointment_time} - ${app.patient_name} (${app.status || 'Scheduled'})`}
                                                        >
                                                            {app.appointment_time} {app.patient_name}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Sub-Workstation 2: SOAP NOTES VIEW */}
            {subTab === 'notes' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
                    <div className="admin-card">
                        <h3 style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-heading)', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '10px', marginBottom: '18px' }}>
                            ✍️ Log New SOAP Clinical Entry
                        </h3>
                        <form onSubmit={handleSaveSoapNote}>
                            <div className="form-group" style={{ marginBottom: '12px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700 }}>Select Patient *</label>
                                <select className="search-input" style={{ width: '100%', padding: '10px' }} value={selectedPatient} onChange={e => setSelectedPatient(e.target.value)} required>
                                    <option value="">-- Choose Patient File --</option>
                                    {patients.map((p, idx) => <option key={idx} value={p.patient_name}>{p.patient_name}</option>)}
                                </select>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 700 }}>Date</label>
                                    <input type="date" className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={soapDate} onChange={e => setSoapDate(e.target.value)} required />
                                </div>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 700 }}>Pain (0–10)</label>
                                    <input type="number" min="0" max="10" className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={soapPain} onChange={e => setSoapPain(e.target.value)} placeholder="e.g. 4" />
                                </div>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 700 }}>Clinician</label>
                                    <select className="search-input" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={soapClinician} onChange={e => setSoapClinician(e.target.value)}>
                                        {clinicians.map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="form-group" style={{ marginBottom: '12px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700 }}>Subjective (Symptoms &amp; patient report)</label>
                                <textarea className="search-input" rows="2" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={subjective} onChange={e => setSubjective(e.target.value)} required />
                            </div>
                            <div className="form-group" style={{ marginBottom: '12px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700 }}>Objective (ROM, tests, palpation)</label>
                                <textarea className="search-input" rows="2" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={objective} onChange={e => setObjective(e.target.value)} required />
                            </div>
                            <div className="form-group" style={{ marginBottom: '12px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700 }}>Assessment (Clinical progress)</label>
                                <textarea className="search-input" rows="2" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={assessment} onChange={e => setAssessment(e.target.value)} required />
                            </div>
                            <div className="form-group" style={{ marginBottom: '18px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700 }}>Plan (Exercises, next session)</label>
                                <textarea className="search-input" rows="2" style={{ width: '100%', minWidth: 0, padding: '8px' }} value={plan} onChange={e => setPlan(e.target.value)} required />
                            </div>
                            <button type="submit" className="btn-action btn-action-teal" style={{ width: '100%', justifyContent: 'center' }}>Save SOAP Clinical Note</button>
                        </form>
                    </div>

                    <div className="admin-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '10px', marginBottom: '18px' }}>
                            <h3 style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-heading)' }}>📁 SOAP Progression History</h3>
                            {selectedPatient && onOpenPatient && (
                                <button type="button" className="btn-action btn-action-outline" style={{ padding: '5px 10px', fontSize: '11.5px' }} onClick={() => onOpenPatient(selectedPatient)}>
                                    👤 Open 360°
                                </button>
                            )}
                        </div>
                        {selectedPatient ? (
                            soapNotes.filter(n => n.patient_name === selectedPatient).length === 0 ? (
                                <p style={{ fontSize: '12.5px', color: 'var(--gray)' }}>No clinical entries logged yet for {selectedPatient}.</p>
                            ) : (
                                soapNotes.filter(n => n.patient_name === selectedPatient).map(n => (
                                    <div key={n.id} style={{ border: '1px solid var(--gray-light)', padding: '14px', borderRadius: '8px', backgroundColor: '#fff', marginBottom: '12px', fontSize: '12.5px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(0,0,0,0.04)', paddingBottom: '6px', marginBottom: '8px' }}>
                                            <strong>{n.session_date} &bull; {n.clinician_name || 'Dr. Swetha R. M.'}</strong>
                                            {n.pain_score !== null && n.pain_score !== undefined && (
                                                <span style={{ color: '#ef4444', fontWeight: 700 }}>Pain: {n.pain_score}/10</span>
                                            )}
                                        </div>
                                        <div><strong>S:</strong> {n.subjective}</div>
                                        <div><strong>O:</strong> {n.objective}</div>
                                        <div><strong>A:</strong> {n.assessment}</div>
                                        <div><strong>P:</strong> {n.plan}</div>
                                    </div>
                                ))
                            )
                        ) : (
                            <div style={{ textAlign: 'center', padding: '40px 20px', backgroundColor: '#FDFBF7', borderRadius: '8px', border: '1px dashed var(--gray-light)', color: 'var(--gray)', fontSize: '12.5px' }}>
                                Select a patient on the left to load their SOAP notes history.
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* MODAL 1: BOOK APPOINTMENT */}
            {isBookModalOpen && (
                <div className="modal active">
                    <div className="modal-content" style={{ maxWidth: '440px' }}>
                        <button type="button" className="close-modal" onClick={() => setIsBookModalOpen(false)}>&times;</button>
                        <h3 className="modal-title" style={{ marginBottom: '6px' }}>Book Appointment Slot</h3>
                        <p style={{ fontSize: '12px', color: 'var(--gray)', marginBottom: '16px' }}>Date: <strong>{selectedCalDate}</strong></p>

                        <form onSubmit={handleBookSlot}>
                            <div style={{ display: 'flex', gap: '18px', marginBottom: '14px', fontSize: '12.5px', fontWeight: 700 }}>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                                    <input type="radio" name="lead_type" checked={!isNewLead} onChange={() => setIsNewLead(false)} /> Existing Patient
                                </label>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                                    <input type="radio" name="lead_type" checked={isNewLead} onChange={() => setIsNewLead(true)} /> New Lead / Patient
                                </label>
                            </div>

                            {!isNewLead ? (
                                <div className="form-group" style={{ marginBottom: '12px' }}>
                                    <label style={{ fontSize: '11px', fontWeight: 700 }}>Choose Patient *</label>
                                    <select className="search-input" style={{ width: '100%', padding: '10px' }} value={bookingPatient} onChange={e => setBookingPatient(e.target.value)} required={!isNewLead}>
                                        <option value="">-- Choose Patient --</option>
                                        {patients.map((p, idx) => <option key={idx} value={p.patient_name}>{p.patient_name}</option>)}
                                    </select>
                                </div>
                            ) : (
                                <>
                                    <div className="form-group" style={{ marginBottom: '12px' }}>
                                        <label style={{ fontSize: '11px', fontWeight: 700 }}>Full Name *</label>
                                        <input type="text" className="search-input" style={{ width: '100%' }} value={newLeadName} onChange={e => setNewLeadName(e.target.value)} required={isNewLead} />
                                    </div>
                                    <div className="form-group" style={{ marginBottom: '12px' }}>
                                        <label style={{ fontSize: '11px', fontWeight: 700 }}>Mobile Number</label>
                                        <input type="tel" className="search-input" style={{ width: '100%' }} value={newLeadPhone} onChange={e => setNewLeadPhone(e.target.value)} placeholder="10-digit number" />
                                    </div>
                                </>
                            )}

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 700 }}>Time Slot *</label>
                                    <input type="time" className="search-input" style={{ width: '100%', minWidth: 0 }} value={appTime} onChange={e => setAppTime(e.target.value)} required />
                                </div>
                                <div>
                                    <label style={{ fontSize: '11px', fontWeight: 700 }}>Clinician</label>
                                    <select className="search-input" style={{ width: '100%', minWidth: 0 }} value={appClinician} onChange={e => setAppClinician(e.target.value)}>
                                        {clinicians.map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="form-group" style={{ marginBottom: '18px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700 }}>Goals / Remarks</label>
                                <input type="text" className="search-input" style={{ width: '100%' }} placeholder="e.g. Knee ROM assessment" value={appNotes} onChange={e => setAppNotes(e.target.value)} />
                            </div>

                            <div style={{ display: 'flex', gap: '10px' }}>
                                <button type="button" className="btn-action btn-action-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setIsBookModalOpen(false)}>Cancel</button>
                                <button type="submit" className="btn-action btn-action-primary" style={{ flex: 1, justifyContent: 'center' }}>Confirm Booking</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL 2: APPOINTMENT DETAILS & 1-CLICK CHECK-IN */}
            {selectedApp && (
                <div className="modal active">
                    <div className="modal-content" style={{ maxWidth: '460px' }}>
                        <button type="button" className="close-modal" onClick={() => { setSelectedApp(null); setShowQuickBill(false); }}>&times;</button>
                        <h3 className="modal-title" style={{ marginBottom: '12px' }}>Appointment Details</h3>

                        <div style={{ fontSize: '13px', borderTop: '1px solid var(--gray-light)', borderBottom: '1px solid var(--gray-light)', padding: '12px 0', marginBottom: '16px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div><strong>Patient:</strong> {selectedApp.patient_name}</div>
                            <div><strong>Date &amp; Time:</strong> {selectedApp.appointment_date} at {selectedApp.appointment_time}</div>
                            <div><strong>Clinician:</strong> {selectedApp.clinician_name || 'Dr. Swetha R. M. (PT)'}</div>
                            {selectedApp.notes && <div><strong>Notes:</strong> {selectedApp.notes}</div>}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                                <strong>Status:</strong>
                                <select
                                    className="search-input"
                                    style={{ minWidth: '140px', padding: '5px 8px', fontSize: '12px' }}
                                    value={selectedApp.status || 'Scheduled'}
                                    onChange={e => handleUpdateAppStatus(selectedApp.id, e.target.value)}
                                >
                                    {APPOINTMENT_STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
                                </select>
                            </div>
                        </div>

                        {showQuickBill ? (
                            <form onSubmit={handleCompleteAndLogSession} style={{ background: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid var(--gray-light)', marginBottom: '12px' }}>
                                <h4 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '10px' }}>✅ Complete &amp; Log Session Fee</h4>
                                <div style={{ marginBottom: '8px' }}>
                                    <label style={{ fontSize: '11px', fontWeight: 700 }}>Therapy Type</label>
                                    <select className="search-input" style={{ width: '100%', minWidth: 0, padding: '7px' }} value={quickTherapy} onChange={e => {
                                        setQuickTherapy(e.target.value);
                                        const found = rateCard.find(r => r.therapy === e.target.value);
                                        if (found) setQuickFee(String(found.fee));
                                    }}>
                                        {rateCard.map(r => <option key={r.therapy} value={r.therapy}>{r.therapy}</option>)}
                                    </select>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', marginBottom: '12px' }}>
                                    <div>
                                        <label style={{ fontSize: '10.5px', fontWeight: 700 }}>Fee (₹)</label>
                                        <input type="number" className="search-input" style={{ width: '100%', minWidth: 0, padding: '7px' }} value={quickFee} onChange={e => setQuickFee(e.target.value)} required />
                                    </div>
                                    <div>
                                        <label style={{ fontSize: '10.5px', fontWeight: 700 }}>Status</label>
                                        <select className="search-input" style={{ width: '100%', minWidth: 0, padding: '7px' }} value={quickPayStatus} onChange={e => setQuickPayStatus(e.target.value)}>
                                            <option value="Paid">Paid</option>
                                            <option value="Pending">Pending</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label style={{ fontSize: '10.5px', fontWeight: 700 }}>Mode</label>
                                        <select className="search-input" style={{ width: '100%', minWidth: 0, padding: '7px' }} value={quickPayMode} onChange={e => setQuickPayMode(e.target.value)}>
                                            <option value="UPI">UPI</option>
                                            <option value="Cash">Cash</option>
                                            <option value="Card">Card</option>
                                        </select>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                    <button type="button" className="btn-action btn-action-outline" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setShowQuickBill(false)}>Back</button>
                                    <button type="submit" className="btn-action btn-action-primary" style={{ flex: 1, justifyContent: 'center' }}>Save &amp; Complete</button>
                                </div>
                            </form>
                        ) : (
                            <div style={{ display: 'flex', gap: '8px', flexDirection: 'column' }}>
                                <button type="button" className="btn-action btn-action-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setShowQuickBill(true)}>
                                    ✅ Complete &amp; Log Session Fee
                                </button>
                                <button
                                    type="button"
                                    className="btn-action"
                                    style={{ width: '100%', justifyContent: 'center', background: '#dcfce7', color: '#15803d' }}
                                    onClick={() => sendAppointmentReminder({
                                        phone: selectedApp.phone_number || getPatientPhone(selectedApp.patient_name),
                                        name: selectedApp.patient_name,
                                        date: selectedApp.appointment_date,
                                        time: selectedApp.appointment_time,
                                        clinician: selectedApp.clinician_name,
                                        templates: settings.whatsapp_templates
                                    })}
                                >
                                    💬 Send WhatsApp Reminder
                                </button>
                                {onOpenPatient && (
                                    <button type="button" className="btn-action btn-action-outline" style={{ width: '100%', justifyContent: 'center' }} onClick={() => { const n = selectedApp.patient_name; setSelectedApp(null); onOpenPatient(n); }}>
                                        👤 Open Patient 360° Profile
                                    </button>
                                )}
                                <button type="button" className="btn-action btn-action-teal" style={{ width: '100%', justifyContent: 'center' }} onClick={() => {
                                    setSelectedPatient(selectedApp.patient_name);
                                    setSoapDate(selectedApp.appointment_date);
                                    setSubTab('notes');
                                    setSelectedApp(null);
                                }}>
                                    ✍️ Write SOAP Progression Note
                                </button>
                                <button type="button" className="btn-action btn-action-outline" style={{ width: '100%', justifyContent: 'center' }} onClick={() => handleExportICS(selectedApp)}>
                                    📅 Export to Calendar (.ics)
                                </button>
                                <button type="button" className="btn-action btn-action-outline" style={{ width: '100%', justifyContent: 'center', borderColor: '#ef4444', color: '#ef4444' }} onClick={() => handleCancelAppointment(selectedApp.id)}>
                                    ❌ Delete Appointment
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
