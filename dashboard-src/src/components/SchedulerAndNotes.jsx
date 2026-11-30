import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';

export default function SchedulerAndNotes() {
    const [patients, setPatients] = useState([]);
    const [appointments, setAppointments] = useState([]);
    const [soapNotes, setSoapNotes] = useState([]);
    const [loading, setLoading] = useState(true);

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
    const [appNotes, setAppNotes] = useState('');

    // Lead states (New Patients/Leads who are not registered)
    const [isNewLead, setIsNewLead] = useState(false);
    const [newLeadName, setNewLeadName] = useState('');
    const [newLeadPhone, setNewLeadPhone] = useState('');

    // Appointment detail modal state
    const [selectedApp, setSelectedApp] = useState(null);

    // SOAP Note form states
    const [soapDate, setSoapDate] = useState(new Date().toISOString().split('T')[0]);
    const [subjective, setSubjective] = useState('');
    const [objective, setObjective] = useState('');
    const [assessment, setAssessment] = useState('');
    const [plan, setPlan] = useState('');

    // Load data
    const loadData = async () => {
        setLoading(true);
        try {
            if (supabase) {
                // Patients list
                const { data: pList } = await supabase
                    .from('billing_patients')
                    .select('patient_name, phone_number')
                    .order('patient_name', { ascending: true });
                setPatients(pList || []);

                // Appointments
                const { data: aList } = await supabase
                    .from('clinic_appointments')
                    .select('*')
                    .order('appointment_date', { ascending: true });
                if (aList) setAppointments(aList);
                else loadLocalAppointments();

                // SOAP Notes
                const { data: sList } = await supabase
                    .from('clinical_soap_notes')
                    .select('*')
                    .order('session_date', { ascending: false });
                if (sList) setSoapNotes(sList);
                else loadLocalSoapNotes();
            } else {
                loadLocalData();
            }
        } catch (err) {
            console.warn("Using local storage fallback modes.");
            loadLocalData();
        } finally {
            setLoading(false);
        }
    };

    const loadLocalData = () => {
        const localP = JSON.parse(localStorage.getItem('local_patients') || '[]');
        if (localP.length > 0) {
            setPatients(localP);
        } else {
            setPatients([{ patient_name: 'Aditi Sharma', phone_number: '9876543210' }, { patient_name: 'Rahul Sharma', phone_number: '9876543211' }]);
        }
        loadLocalAppointments();
        loadLocalSoapNotes();
    };

    const loadLocalAppointments = () => {
        const list = JSON.parse(localStorage.getItem('local_appointments') || '[]');
        if (list.length === 0) {
            const defaults = [
                { id: 1, patient_name: 'Aditi Sharma', appointment_date: new Date().toISOString().split('T')[0], appointment_time: '10:30', notes: 'Assess knee flexion ROM.' },
                { id: 2, patient_name: 'Rahul Sharma', appointment_date: new Date(Date.now() + 86400000).toISOString().split('T')[0], appointment_time: '14:00', notes: 'Glute activation check.' }
            ];
            localStorage.setItem('local_appointments', JSON.stringify(defaults));
            setAppointments(defaults);
        } else {
            setAppointments(list);
        }
    };

    const loadLocalSoapNotes = () => {
        const list = JSON.parse(localStorage.getItem('local_soap_notes') || '[]');
        if (list.length === 0) {
            const defaults = [
                { id: 1, patient_name: 'Aditi Sharma', session_date: '2026-07-18', subjective: 'Patient reports reduced knee flexion pain (reduced from 6 to 3).', objective: 'Knee flexion ROM increased to 125 degrees.', assessment: 'Rehab progressing well. Patellar tracking stable.', plan: 'Progress to dynamic squats.' }
            ];
            localStorage.setItem('local_soap_notes', JSON.stringify(defaults));
            setSoapNotes(defaults);
        } else {
            setSoapNotes(list);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    // Save Appointment
    const handleBookSlot = async (e) => {
        e.preventDefault();
        
        const finalName = isNewLead ? newLeadName.trim() : bookingPatient;
        if (!finalName || !selectedCalDate || !appTime) return;

        const payload = {
            patient_name: finalName,
            appointment_date: selectedCalDate,
            appointment_time: appTime,
            notes: appNotes
        };

        try {
            // Register Lead dynamically in Patients Master Directory
            if (isNewLead) {
                const newPatientPayload = {
                    patient_name: finalName,
                    phone_number: newLeadPhone.trim() || null,
                    start_date: selectedCalDate,
                    planned_sessions: 10
                };
                if (supabase) {
                    await supabase.from('billing_patients').insert([newPatientPayload]);
                } else {
                    const localP = JSON.parse(localStorage.getItem('local_patients') || '[]');
                    localStorage.setItem('local_patients', JSON.stringify([...localP, newPatientPayload]));
                }
            }

            if (supabase) {
                const { error } = await supabase
                    .from('clinic_appointments')
                    .insert([payload]);
                if (error) throw error;
                await loadData();
            } else {
                throw new Error();
            }
        } catch (err) {
            const list = JSON.parse(localStorage.getItem('local_appointments') || '[]');
            const updated = [...list, { id: Date.now(), ...payload }].sort((a,b) => a.appointment_date.localeCompare(b.appointment_date));
            localStorage.setItem('local_appointments', JSON.stringify(updated));
            setAppointments(updated);
            await loadData();
        }

        setIsBookModalOpen(false);
        setBookingPatient('');
        setNewLeadName('');
        setNewLeadPhone('');
        setAppNotes('');
        setIsNewLead(false);
    };

    // Export single appointment event to iCalendar .ics format for Titan Calendar
    const handleExportICS = (app) => {
        if (!app) return;
        const title = `Physiyoga Session: ${app.patient_name}`;
        const desc = app.notes || 'Physiyoga clinical rehabilitation session';
        
        // Format dates: YYYYMMDD
        const dateStr = app.appointment_date.replace(/-/g, '');
        const timeStr = app.appointment_time.replace(/:/g, '') + '00';

        // Calculate end time (assuming 45 min duration)
        const [hours, minutes] = app.appointment_time.split(':').map(Number);
        const endMinutes = minutes + 45;
        const endHours = hours + Math.floor(endMinutes / 60);
        const endMinutesFormatted = String(endMinutes % 60).padStart(2, '0');
        const endHoursFormatted = String(endHours % 24).padStart(2, '0');
        const endTimeStr = `${endHoursFormatted}${endMinutesFormatted}00`;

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
    };

    // Cancel/Delete Appointment
    const handleCancelAppointment = async (id) => {
        if (!confirm('Cancel this scheduled appointment?')) return;

        try {
            if (supabase && typeof id === 'number') {
                await supabase.from('clinic_appointments').delete().eq('id', id);
                await loadData();
            } else {
                throw new Error();
            }
        } catch {
            const list = JSON.parse(localStorage.getItem('local_appointments') || '[]');
            const updated = list.filter(item => item.id !== id);
            localStorage.setItem('local_appointments', JSON.stringify(updated));
            setAppointments(updated);
        }

        setSelectedApp(null);
    };

    // Save SOAP Note
    const handleSaveSoapNote = async (e) => {
        e.preventDefault();
        if (!selectedPatient || !subjective || !objective || !assessment || !plan) {
            alert('Please fill out all clinical note sections (S, O, A, P).');
            return;
        }

        const payload = {
            patient_name: selectedPatient,
            session_date: soapDate,
            subjective,
            objective,
            assessment,
            plan
        };

        try {
            if (supabase) {
                const { error } = await supabase
                    .from('clinical_soap_notes')
                    .insert([payload]);
                if (error) throw error;
                await loadData();
            } else {
                throw new Error();
            }
        } catch {
            const list = JSON.parse(localStorage.getItem('local_soap_notes') || '[]');
            const updated = [{ id: Date.now(), ...payload }, ...list];
            localStorage.setItem('local_soap_notes', JSON.stringify(updated));
            setSoapNotes(updated);
        }

        setSubjective('');
        setObjective('');
        setAssessment('');
        setPlan('');
        alert('SOAP Clinical Note successfully logged.');
    };

    // Calendar Generation helpers
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];

    const getDaysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
    const getFirstDayOfMonth = (y, m) => new Date(y, m, 1).getDay();

    const daysInMonth = getDaysInMonth(year, month);
    const startDayIndex = getFirstDayOfMonth(year, month);

    const prevMonthAction = () => {
        setCurrentDate(new Date(year, month - 1, 1));
    };

    const nextMonthAction = () => {
        setCurrentDate(new Date(year, month + 1, 1));
    };

    // Prepare days grid
    const calendarDays = [];
    // Previous month filler days
    for (let i = 0; i < startDayIndex; i++) {
        calendarDays.push(null);
    }
    // Active month days
    for (let i = 1; i <= daysInMonth; i++) {
        calendarDays.push(i);
    }

    const formatDateString = (dayNum) => {
        if (!dayNum) return '';
        const mm = String(month + 1).padStart(2, '0');
        const dd = String(dayNum).padStart(2, '0');
        return `${year}-${mm}-${dd}`;
    };

    return (
        <div>
            <div className="section-header">
                <div className="section-title">
                    <h1>Clinician Workstation</h1>
                    <p>Visual scheduling calendar and patient SOAP notes tracker.</p>
                </div>
                {/* Switch sub-tabs */}
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button 
                        className={subTab === 'calendar' ? 'btn-action btn-action-primary' : 'btn-action btn-action-outline'}
                        onClick={() => setSubTab('calendar')}
                    >
                        📅 Appointment Calendar
                    </button>
                    <button 
                        className={subTab === 'notes' ? 'btn-action btn-action-primary' : 'btn-action btn-action-outline'}
                        onClick={() => setSubTab('notes')}
                    >
                        📝 SOAP Notes Directory
                    </button>
                </div>
            </div>

            {/* Sub-Workstation 1: CALENDAR VIEW */}
            {subTab === 'calendar' && (
                <div className="admin-card" style={{ padding: '25px' }}>
                    {/* Calendar month selector header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px' }}>
                        <button className="btn-action btn-action-outline" onClick={prevMonthAction}>◀ Previous</button>
                        <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '20px', fontWeight: 800, color: 'var(--secondary)' }}>
                            {monthNames[month]} {year}
                        </h2>
                        <button className="btn-action btn-action-outline" onClick={nextMonthAction}>Next ▶</button>
                    </div>

                    {/* Calendar grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', border: '1.5px solid var(--gray-light)', borderRadius: '8px', overflow: 'hidden' }}>
                        {/* Day headers */}
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(dName => (
                            <div key={dName} style={{ textAlign: 'center', padding: '12px 5px', backgroundColor: 'var(--secondary)', color: '#fff', fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                {dName}
                            </div>
                        ))}

                        {/* Calendar cells */}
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
                                        minHeight: '90px',
                                        border: '0.5px solid var(--gray-light)',
                                        padding: '8px',
                                        backgroundColor: day ? '#fff' : '#f8fafc',
                                        cursor: day ? 'pointer' : 'default',
                                        transition: 'background 0.2s',
                                        position: 'relative'
                                    }}
                                    className="cal-day-cell"
                                >
                                    {/* Date number */}
                                    {day && (
                                        <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--secondary)' }}>
                                            {day}
                                        </span>
                                    )}

                                    {/* Day appointments pills */}
                                    {day && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '6px' }}>
                                            {dayApps.map(app => (
                                                <div 
                                                    key={app.id}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setSelectedApp(app);
                                                    }}
                                                    style={{
                                                        fontSize: '10px',
                                                        fontWeight: 700,
                                                        backgroundColor: 'rgba(255,149,0,0.08)',
                                                        color: 'var(--primary)',
                                                        padding: '3px 6px',
                                                        borderRadius: '4px',
                                                        overflow: 'hidden',
                                                        textOverflow: 'ellipsis',
                                                        whiteSpace: 'nowrap',
                                                        border: '0.5px solid rgba(255,149,0,0.2)'
                                                    }}
                                                    title={`${app.appointment_time} - ${app.patient_name}`}
                                                >
                                                    {app.appointment_time} {app.patient_name}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Sub-Workstation 2: SOAP NOTES VIEW */}
            {subTab === 'notes' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '30px' }}>
                    
                    {/* SOAP form input card */}
                    <div className="admin-card">
                        <h3 style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-heading)', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '10px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>✍️</span> Log New Clinical Entry
                        </h3>

                        <form onSubmit={handleSaveSoapNote}>
                            <div className="form-group" style={{ marginBottom: '15px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700 }}>Select Patient *</label>
                                <select className="search-input" style={{ width: '100%', padding: '10px' }} value={selectedPatient} onChange={e => setSelectedPatient(e.target.value)} required>
                                    <option value="">-- Choose Patient File --</option>
                                    {patients.map((p, idx) => (
                                        <option key={idx} value={p.patient_name}>{p.patient_name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group" style={{ marginBottom: '15px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700 }}>Treatment Date</label>
                                <input type="date" className="search-input" style={{ width: '100%' }} value={soapDate} onChange={e => setSoapDate(e.target.value)} required />
                            </div>

                            <div className="form-group" style={{ marginBottom: '15px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700 }}>Subjective (Patient symptoms, comments, pain status)</label>
                                <textarea className="form-textarea" rows="2" style={{ padding: '8px' }} placeholder="e.g. Reports stiffness in shoulder on lateral raise." value={subjective} onChange={e => setSubjective(e.target.value)} required></textarea>
                            </div>

                            <div className="form-group" style={{ marginBottom: '15px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700 }}>Objective (Practitioner tests, range of motion, muscle checks)</label>
                                <textarea className="form-textarea" rows="2" style={{ padding: '8px' }} placeholder="e.g. Passive shoulder abduction ROM is 110 degrees with end-range pain." value={objective} onChange={e => setObjective(e.target.value)} required></textarea>
                            </div>

                            <div className="form-group" style={{ marginBottom: '15px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700 }}>Assessment (Clinical progress assessment findings)</label>
                                <textarea className="form-textarea" rows="2" style={{ padding: '8px' }} placeholder="e.g. Rotator cuff tendonitis showing stable progression." value={assessment} onChange={e => setAssessment(e.target.value)} required></textarea>
                            </div>

                            <div className="form-group" style={{ marginBottom: '20px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700 }}>Plan (Assigned exercises, parameters, next appointment)</label>
                                <textarea className="form-textarea" rows="2" style={{ padding: '8px' }} placeholder="e.g. Plan internal rotation bands, 3x daily. Next session Thursday." value={plan} onChange={e => setPlan(e.target.value)} required></textarea>
                            </div>

                            <button type="submit" className="btn-action btn-action-teal" style={{ width: '100%', justifyContent: 'center' }}>
                                Save SOAP Clinical Note
                            </button>
                        </form>
                    </div>

                    {/* SOAP history cards */}
                    <div className="admin-card">
                        <h3 style={{ fontSize: '15px', fontWeight: 700, fontFamily: 'var(--font-heading)', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '10px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>📁</span> SOAP Progression Notes History
                        </h3>

                        {selectedPatient ? (
                            <div>
                                <h4 style={{ fontSize: '12px', fontWeight: 700, color: 'var(--secondary)', textTransform: 'uppercase', marginBottom: '12px' }}>
                                    Case Notes for {selectedPatient}
                                </h4>
                                {soapNotes.filter(n => n.patient_name === selectedPatient).length === 0 ? (
                                    <p style={{ fontSize: '12px', color: 'var(--gray)' }}>No clinical entries logged yet.</p>
                                ) : (
                                    soapNotes.filter(n => n.patient_name === selectedPatient).map(n => (
                                        <div key={n.id} style={{ border: '1px solid var(--gray-light)', padding: '15px', borderRadius: '8px', backgroundColor: '#fff', marginBottom: '15px' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(0,0,0,0.03)', paddingBottom: '6px', marginBottom: '8px' }}>
                                                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--secondary)' }}>Date: {n.session_date}</span>
                                                <span style={{ fontSize: '11px', color: 'var(--gray)' }}>Dr. Swetha R. M.</span>
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
                                                <div><strong>S:</strong> <span style={{ color: 'var(--gray-600)' }}>{n.subjective}</span></div>
                                                <div><strong>O:</strong> <span style={{ color: 'var(--gray-600)' }}>{n.objective}</span></div>
                                                <div><strong>A:</strong> <span style={{ color: 'var(--gray-600)' }}>{n.assessment}</span></div>
                                                <div><strong>P:</strong> <span style={{ color: 'var(--gray-600)' }}>{n.plan}</span></div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        ) : (
                            <div style={{ textAlign: 'center', padding: '40px 20px', backgroundColor: '#FDFBF7', borderRadius: '8px', border: '1px dashed var(--gray-light)' }}>
                                <span style={{ fontSize: '32px', display: 'block', marginBottom: '10px' }}>📁</span>
                                <p style={{ fontSize: '12px', color: 'var(--gray)' }}>Select a patient file to load their history notes.</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* MODAL 1: BOOK APPOINTMENT FOR DAY */}
            {isBookModalOpen && (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 100, padding: '20px' }}>
                    <div style={{ backgroundColor: '#fff', borderRadius: '16px', maxWidth: '420px', width: '100%', padding: '30px', border: '1px solid var(--gray-light)', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
                        <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 800, marginBottom: '10px', color: 'var(--secondary)' }}>
                            Book Appointment Slot
                        </h3>
                        <p style={{ fontSize: '12px', color: 'var(--gray)', marginBottom: '18px' }}>
                            Booking a session for date: <strong>{selectedCalDate}</strong>
                        </p>

                        <form onSubmit={handleBookSlot}>
                            {/* Toggle Lead Type */}
                            <div style={{ display: 'flex', gap: '20px', marginBottom: '18px', fontSize: '12px', fontWeight: 700, color: 'var(--secondary)' }}>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                                    <input type="radio" name="lead_type" checked={!isNewLead} onChange={() => setIsNewLead(false)} />
                                    Existing Patient
                                </label>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                                    <input type="radio" name="lead_type" checked={isNewLead} onChange={() => setIsNewLead(true)} />
                                    New Lead / Patient
                                </label>
                            </div>

                            {!isNewLead ? (
                                <div className="form-group" style={{ marginBottom: '12px' }}>
                                    <label style={{ fontSize: '11px', fontWeight: 700 }}>Choose Patient *</label>
                                    <select className="search-input" style={{ width: '100%', padding: '10px' }} value={bookingPatient} onChange={e => setBookingPatient(e.target.value)} required={!isNewLead}>
                                        <option value="">-- Choose Patient --</option>
                                        {patients.map((p, idx) => (
                                            <option key={idx} value={p.patient_name}>{p.patient_name}</option>
                                        ))}
                                    </select>
                                </div>
                            ) : (
                                <>
                                    <div className="form-group" style={{ marginBottom: '12px' }}>
                                        <label style={{ fontSize: '11px', fontWeight: 700 }}>Lead / Patient Full Name *</label>
                                        <input type="text" className="search-input" style={{ width: '100%' }} placeholder="Enter full name" value={newLeadName} onChange={e => setNewLeadName(e.target.value)} required={isNewLead} />
                                    </div>
                                    <div className="form-group" style={{ marginBottom: '12px' }}>
                                        <label style={{ fontSize: '11px', fontWeight: 700 }}>Mobile Number (Optional)</label>
                                        <input type="tel" className="search-input" style={{ width: '100%' }} placeholder="10-digit number" value={newLeadPhone} onChange={e => setNewLeadPhone(e.target.value)} />
                                    </div>
                                </>
                            )}

                            <div className="form-group" style={{ marginBottom: '12px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700 }}>Time Slot *</label>
                                <input type="time" className="search-input" style={{ width: '100%' }} value={appTime} onChange={e => setAppTime(e.target.value)} required />
                            </div>

                            <div className="form-group" style={{ marginBottom: '20px' }}>
                                <label style={{ fontSize: '11px', fontWeight: 700 }}>Goals / Remarks</label>
                                <input type="text" className="search-input" style={{ width: '100%' }} placeholder="e.g. Range of motion assessment" value={appNotes} onChange={e => setAppNotes(e.target.value)} />
                            </div>

                            <div style={{ display: 'flex', gap: '10px' }}>
                                <button type="button" className="btn-action btn-action-outline" style={{ flex: 1 }} onClick={() => setIsBookModalOpen(false)}>Cancel</button>
                                <button type="submit" className="btn-action btn-action-primary" style={{ flex: 1 }}>Confirm Booking</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL 2: APPOINTMENT DETAILS */}
            {selectedApp && (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 100, padding: '20px' }}>
                    <div style={{ backgroundColor: '#fff', borderRadius: '16px', maxWidth: '420px', width: '100%', padding: '30px', border: '1px solid var(--gray-light)', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', position: 'relative' }}>
                        <button style={{ position: 'absolute', top: '15px', right: '15px', border: 'none', background: 'none', fontSize: '18px', cursor: 'pointer', color: 'var(--gray)' }} onClick={() => setSelectedApp(null)}>✕</button>
                        
                        <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 800, marginBottom: '15px', color: 'var(--secondary)' }}>
                            Appointment Details
                        </h3>

                        <div style={{ fontSize: '13px', borderTop: '1px solid var(--gray-light)', borderBottom: '1px solid var(--gray-light)', padding: '15px 0', marginBottom: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <div><strong>Patient Name:</strong> {selectedApp.patient_name}</div>
                            <div><strong>Date:</strong> {selectedApp.appointment_date}</div>
                            <div><strong>Time:</strong> {selectedApp.appointment_time}</div>
                            {selectedApp.notes && <div><strong>Goals / Remarks:</strong> {selectedApp.notes}</div>}
                        </div>

                        <div style={{ display: 'flex', gap: '10px', flexDirection: 'column' }}>
                            <button 
                                className="btn-action btn-action-teal" 
                                style={{ width: '100%', justifyContent: 'center' }} 
                                onClick={() => {
                                    setSelectedPatient(selectedApp.patient_name);
                                    setSoapDate(selectedApp.appointment_date);
                                    setSubTab('notes');
                                    setSelectedApp(null);
                                }}
                            >
                                ✍️ Write SOAP Progression Note
                            </button>
                            <button 
                                className="btn-action btn-action-outline" 
                                style={{ width: '100%', justifyContent: 'center', border: '1px solid var(--primary)', color: 'var(--primary)' }} 
                                onClick={() => handleExportICS(selectedApp)}
                            >
                                📅 Sync / Export to Titan Calendar
                            </button>
                            <button 
                                className="btn-action btn-action-outline" 
                                style={{ width: '100%', justifyContent: 'center', border: '1px solid #ef4444', color: '#ef4444' }} 
                                onClick={() => handleCancelAppointment(selectedApp.id)}
                            >
                                ❌ Cancel/Delete Appointment
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
