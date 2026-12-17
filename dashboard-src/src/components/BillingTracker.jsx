import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';

const DEFAULT_BILLING_FALLBACK = [
    { date: "2026-07-15", name: "Ananya Rao", type: "Spine Rehabilitation", sessions: 5, fee: 7500, status: "Paid" },
    { date: "2026-07-14", name: "Rohan Saxena", type: "Orthopedic Therapy", sessions: 3, fee: 4500, status: "Paid" },
    { date: "2026-07-14", name: "Sunita Deshmukh", type: "Therapeutic Yoga Session", sessions: 12, fee: 18000, status: "Paid" },
    { date: "2026-07-13", name: "Vikram Sen", type: "Spine Rehabilitation", sessions: 8, fee: 12000, status: "Pending" },
    { date: "2026-07-12", name: "Dr. Swetha R. M.", type: "Dry Needling Treatment", sessions: 2, fee: 3000, status: "Paid" },
    { date: "2026-07-10", name: "Kartik Nair", type: "Orthopedic Therapy", sessions: 6, fee: 9000, status: "Pending" },
    { date: "2026-07-09", name: "Meera Nair", type: "Therapeutic Yoga Session", sessions: 10, fee: 15000, status: "Paid" }
];

export default function BillingTracker() {
    const [patients, setPatients] = useState([]);
    const [sessions, setSessions] = useState([]);
    const [therapyTypes, setTherapyTypes] = useState([
        'Orthopedic Therapy', 'Spine Rehabilitation', 'Therapeutic Yoga Session', 'Dry Needling Treatment'
    ]);

    // Active subtabs: 'patients' or 'sessions'
    const [subtab, setSubtab] = useState('patients');

    // Search and filter inputs
    const [patientSearch, setPatientSearch] = useState('');
    const [sessionSearch, setSessionSearch] = useState('');
    const [sessionYear, setSessionYear] = useState(String(new Date().getFullYear()));
    const [sessionMonth, setSessionMonth] = useState('');

    // Statistics state
    const [totalSessions, setTotalSessions] = useState(0);
    const [totalPaid, setTotalPaid] = useState(0);
    const [totalPending, setTotalPending] = useState(0);

    // Modals visibility state
    const [isAddPatientOpen, setIsAddPatientOpen] = useState(false);
    const [isAddSessionOpen, setIsAddSessionOpen] = useState(false);
    const [isEditPatientOpen, setIsEditPatientOpen] = useState(false);
    const [isEditSessionOpen, setIsEditSessionOpen] = useState(false);
    const [isReceiptOpen, setIsReceiptOpen] = useState(false);
    const [activeDropdown, setActiveDropdown] = useState(null);

    // Form inputs state
    // 1. New Patient form
    const [newPatName, setNewPatName] = useState('');
    const [newPatPhone, setNewPatPhone] = useState('');
    const [newPatStart, setNewPatStart] = useState('');
    const [newPatPlanned, setNewPatPlanned] = useState(10);

    // 2. New Session form
    const [selPatient, setSelPatient] = useState('');
    const [selDate, setSelDate] = useState('');
    const [selTherapy, setSelTherapy] = useState('');
    const [customTherapy, setCustomTherapy] = useState('');
    const [selCount, setSelCount] = useState(1);
    const [selFee, setSelFee] = useState('');
    const [selStatus, setSelStatus] = useState('Paid');

    // 3. Edit Patient form
    const [editPatId, setEditPatId] = useState('');
    const [editPatOldName, setEditPatOldName] = useState('');
    const [editPatName, setEditPatName] = useState('');
    const [editPatPhone, setEditPatPhone] = useState('');
    const [editPatStart, setEditPatStart] = useState('');
    const [editPatPlanned, setEditPatPlanned] = useState(10);

    // 4. Edit Session form
    const [editSessionId, setEditSessionId] = useState('');
    const [editSessionName, setEditSessionName] = useState('');
    const [editSessionDate, setEditSessionDate] = useState('');
    const [editSessionType, setEditSessionType] = useState('');
    const [editSessionCount, setEditSessionCount] = useState(1);
    const [editSessionFee, setEditSessionFee] = useState(0);
    const [editSessionStatus, setEditSessionStatus] = useState('Paid');

    // 5. Receipt details
    const [receiptPatientName, setReceiptPatientName] = useState('');
    const [receiptBillNo, setReceiptBillNo] = useState('');
    const [receiptIncludeGst, setReceiptIncludeGst] = useState(true);
    const [receiptCgstRate, setReceiptCgstRate] = useState(9);
    const [receiptSgstRate, setReceiptSgstRate] = useState(9);
    const [receiptGstMode, setReceiptGstMode] = useState('exclusive'); // 'exclusive' | 'inclusive'

    // Load data from Supabase
    const loadBillingData = async () => {
        try {
            if (!supabase) throw new Error("Supabase client is not loaded.");

            // 1. Custom Therapy Types
            const { data: types, error: typeErr } = await supabase
                .from('custom_therapy_types')
                .select('type_name')
                .order('type_name', { ascending: true });
            
            if (!typeErr && types && types.length > 0) {
                setTherapyTypes(types.map(t => t.type_name));
            }

            // 2. Patient Profile List
            const { data: pList, error: pErr } = await supabase
                .from('billing_patients')
                .select('*')
                .order('patient_name', { ascending: true });

            const pRecords = pList || [];

            // 3. Sessions Completed List
            const { data: sList, error: sErr } = await supabase
                .from('patient_sessions')
                .select('*')
                .order('session_date', { ascending: false });

            const sRecords = (sList || []).map(r => ({
                id: r.id,
                date: r.session_date,
                name: r.patient_name,
                type: r.therapy_type,
                sessions: r.sessions_count,
                fee: r.fee_amount,
                status: r.status
            }));

            setPatients(pRecords);
            setSessions(sRecords);

        } catch (err) {
            console.warn('Failed to load from Supabase, loading fallback placeholders.', err);
            
            // Generate fallback data
            const localSessions = DEFAULT_BILLING_FALLBACK.map((r, idx) => ({ id: idx + 9000, ...r }));
            const uniqueNames = [...new Set(localSessions.map(r => r.name))];
            const localPatients = uniqueNames.map((name, idx) => ({
                id: idx + 5000,
                patient_name: name,
                phone_number: '987654321' + (idx % 10),
                start_date: '2026-07-01',
                planned_sessions: 10
            }));

            setPatients(localPatients);
            setSessions(localSessions);
        }
    };

    useEffect(() => {
        loadBillingData();
    }, []);

    useEffect(() => {
        const handleOutsideClick = () => {
            setActiveDropdown(null);
        };
        window.addEventListener('click', handleOutsideClick);
        return () => window.removeEventListener('click', handleOutsideClick);
    }, []);

    // Filter sessions based on inputs
    const filteredSessions = sessions.filter(s => {
        const matchesYear = sessionYear ? s.date.startsWith(sessionYear) : true;
        const matchesMonth = sessionMonth ? s.date.substring(5, 7) === sessionMonth : true;
        const matchesSearch = sessionSearch.trim() ? (
            s.name.toLowerCase().includes(sessionSearch.toLowerCase()) ||
            s.type.toLowerCase().includes(sessionSearch.toLowerCase())
        ) : true;
        return matchesYear && matchesMonth && matchesSearch;
    });

    // Generate patient aggregate details (sessions, balance, billed, paid)
    const patientAggregates = {};
    patients.forEach(p => {
        patientAggregates[p.patient_name] = {
            id: p.id,
            phone: p.phone_number || 'N/A',
            start: p.start_date || 'N/A',
            planned: p.planned_sessions || 10,
            sessions: 0,
            billed: 0,
            paid: 0,
            balance: 0
        };
    });

    // Populate aggregates from sessions logs
    sessions.forEach(s => {
        if (!patientAggregates[s.name]) {
            patientAggregates[s.name] = {
                id: 'N/A',
                phone: 'N/A',
                start: 'N/A',
                planned: 10,
                sessions: 0,
                billed: 0,
                paid: 0,
                balance: 0
            };
        }
        const agg = patientAggregates[s.name];
        agg.sessions += s.sessions;
        agg.billed += s.fee;
        if (s.status === 'Paid') {
            agg.paid += s.fee;
        } else {
            agg.balance += s.fee;
        }
    });

    // Calculate global statistics indicators (based on filtered sessions list)
    useEffect(() => {
        let totalSessionsCount = 0;
        let totalPaidAmount = 0;
        let totalPendingAmount = 0;

        filteredSessions.forEach(s => {
            totalSessionsCount += s.sessions;
            if (s.status === 'Paid') {
                totalPaidAmount += s.fee;
            } else {
                totalPendingAmount += s.fee;
            }
        });

        setTotalSessions(totalSessionsCount);
        setTotalPaid(totalPaidAmount);
        setTotalPending(totalPendingAmount);
    }, [filteredSessions]);

    // Handle New Patient Register
    const openAddPatient = () => {
        setNewPatStart(new Date().toISOString().split('T')[0]);
        setIsAddPatientOpen(true);
    };

    const handleSaveNewPatient = async (e) => {
        e.preventDefault();
        const payload = {
            patient_name: newPatName.trim(),
            phone_number: newPatPhone.trim() || null,
            start_date: newPatStart,
            planned_sessions: parseInt(newPatPlanned)
        };

        try {
            if (supabase) {
                const { error } = await supabase
                    .from('billing_patients')
                    .insert([payload]);
                if (error) throw error;
                await loadBillingData();
            } else {
                throw new Error("Supabase client is not loaded.");
            }
        } catch (err) {
            console.warn('Failed to insert in DB, logging locally.', err);
            setPatients(prev => [...prev, { id: Date.now(), ...payload }]);
        }

        setIsAddPatientOpen(false);
        setNewPatName('');
        setNewPatPhone('');
    };

    // Handle Log Session Form
    const openAddSession = () => {
        setSelDate(new Date().toISOString().split('T')[0]);
        setCustomTherapy('');
        setSelTherapy('');
        setIsAddSessionOpen(true);
    };

    const handleSaveNewSession = async (e) => {
        e.preventDefault();
        if (!selPatient) {
            alert('Please select a patient first.');
            return;
        }

        let therapyName = selTherapy;
        if (selTherapy === 'ADD_CUSTOM_TYPE') {
            therapyName = customTherapy.trim();
            if (!therapyName) {
                alert('Please enter custom therapy name.');
                return;
            }

            // Insert dynamic custom type into db
            try {
                if (supabase) {
                    await supabase
                        .from('custom_therapy_types')
                        .insert([{ type_name: therapyName }]);
                }
            } catch (err) {
                console.warn('Could not insert custom type:', err);
            }
        }

        const payload = {
            patient_name: selPatient,
            therapy_type: therapyName,
            sessions_count: parseInt(selCount),
            fee_amount: parseInt(selFee),
            status: selStatus,
            session_date: selDate
        };

        try {
            if (supabase) {
                const { error } = await supabase
                    .from('patient_sessions')
                    .insert([payload]);
                if (error) throw error;
                await loadBillingData();
            } else {
                throw new Error("Offline mode.");
            }
        } catch (err) {
            console.warn('Could not insert session in DB, logging locally.', err);
            setSessions(prev => [
                { id: Date.now(), date: payload.session_date, name: payload.patient_name, type: payload.therapy_type, sessions: payload.sessions_count, fee: payload.fee_amount, status: payload.status },
                ...prev
            ]);
        }

        setIsAddSessionOpen(false);
        setSelPatient('');
        setSelFee('');
        setSelCount(1);
    };

    // Handle Edit Patient Profile Form
    const openEditPatient = (pat) => {
        setEditPatId(pat.id);
        setEditPatOldName(pat.name);
        setEditPatName(pat.name);
        setEditPatPhone(pat.phone === 'N/A' ? '' : pat.phone);
        setEditPatStart(pat.start === 'N/A' ? new Date().toISOString().split('T')[0] : pat.start);
        setEditPatPlanned(pat.planned);
        setIsEditPatientOpen(true);
    };

    const handleSaveEditPatient = async (e) => {
        e.preventDefault();
        try {
            if (supabase && editPatId !== 'N/A' && !String(editPatId).includes('5000')) {
                // Update profile
                const { error: pErr } = await supabase
                    .from('billing_patients')
                    .update({
                        patient_name: editPatName.trim(),
                        phone_number: editPatPhone.trim() || null,
                        start_date: editPatStart,
                        planned_sessions: parseInt(editPatPlanned)
                    })
                    .eq('id', editPatId);
                
                if (pErr) throw pErr;

                // Cascade changes to session logs matching old name
                if (editPatOldName !== editPatName) {
                    await supabase
                        .from('patient_sessions')
                        .update({ patient_name: editPatName.trim() })
                        .eq('patient_name', editPatOldName);
                }
                await loadBillingData();
            } else {
                throw new Error("Offline mode.");
            }
        } catch (err) {
            console.warn('Updating locally due to offline state.', err);
            setPatients(prev => prev.map(p => 
                (p.id === editPatId || p.patient_name === editPatOldName) ? {
                    ...p,
                    patient_name: editPatName.trim(),
                    phone_number: editPatPhone.trim(),
                    start_date: editPatStart,
                    planned_sessions: parseInt(editPatPlanned)
                } : p
            ));
            if (editPatOldName !== editPatName) {
                setSessions(prev => prev.map(s => 
                    s.name === editPatOldName ? { ...s, name: editPatName.trim() } : s
                ));
            }
        }

        setIsEditPatientOpen(false);
    };

    // Handle Delete Patient Profile
    const handleDeletePatient = async (patientId, name) => {
        if (!confirm(`Are you sure you want to delete patient "${name}"? This will also permanently delete all of their logged treatment sessions.`)) return;

        try {
            if (supabase && patientId !== 'N/A' && !String(patientId).includes('5000')) {
                const { error: pErr } = await supabase
                    .from('billing_patients')
                    .delete()
                    .eq('id', patientId);
                if (pErr) throw pErr;

                await supabase
                    .from('patient_sessions')
                    .delete()
                    .eq('patient_name', name);
                
                await loadBillingData();
            } else {
                throw new Error("Offline mode.");
            }
        } catch (err) {
            console.warn('Removing patient locally.', err);
            setPatients(prev => prev.filter(p => p.id !== patientId && p.patient_name !== name));
            setSessions(prev => prev.filter(s => s.name !== name));
        }
    };

    // Handle Edit Session Log Form
    const openEditSession = (s) => {
        setEditSessionId(s.id);
        setEditSessionName(s.name);
        setEditSessionDate(s.date);
        setEditSessionType(s.type);
        setEditSessionCount(s.sessions);
        setEditSessionFee(s.fee);
        setEditSessionStatus(s.status);
        setIsEditSessionOpen(true);
    };

    const handleSaveEditSession = async (e) => {
        e.preventDefault();
        try {
            if (supabase && !String(editSessionId).includes('9000')) {
                const { error } = await supabase
                    .from('patient_sessions')
                    .update({
                        session_date: editSessionDate,
                        therapy_type: editSessionType,
                        sessions_count: parseInt(editSessionCount),
                        fee_amount: parseInt(editSessionFee),
                        status: editSessionStatus
                    })
                    .eq('id', editSessionId);
                if (error) throw error;
                await loadBillingData();
            } else {
                throw new Error("Offline mode.");
            }
        } catch (err) {
            console.warn('Updating session locally.', err);
            setSessions(prev => prev.map(s => 
                String(s.id) === String(editSessionId) ? {
                    ...s,
                    date: editSessionDate,
                    type: editSessionType,
                    sessions: parseInt(editSessionCount),
                    fee: parseInt(editSessionFee),
                    status: editSessionStatus
                } : s
            ));
        }

        setIsEditSessionOpen(false);
    };

    // Handle Delete Session Log
    const handleDeleteSession = async (sessionId) => {
        if (!confirm('Are you sure you want to delete this session log record? This action is permanent.')) return;

        try {
            if (supabase && !String(sessionId).includes('9000')) {
                const { error } = await supabase
                    .from('patient_sessions')
                    .delete()
                    .eq('id', sessionId);
                if (error) throw error;
                await loadBillingData();
            } else {
                throw new Error("Offline mode.");
            }
        } catch (err) {
            console.warn('Deleting session locally.', err);
            setSessions(prev => prev.filter(s => String(s.id) !== String(sessionId)));
        }
    };

    // Open Printable Receipt Modal
    const openReceipt = (patientName) => {
        setReceiptPatientName(patientName);
        const todayTag = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        setReceiptBillNo(`PY-${todayTag}-001`);
        setIsReceiptOpen(true);
    };

    // Receipt calculated fields
    const receiptPatient = patients.find(p => p.patient_name === receiptPatientName);
    const receiptSessions = sessions.filter(s => s.name === receiptPatientName);
    
    let receiptDoneCount = 0;
    let receiptTotalCost = 0;
    let receiptTotalPaid = 0;
    receiptSessions.forEach(s => {
        receiptDoneCount += s.sessions;
        receiptTotalCost += s.fee;
        if (s.status === 'Paid') {
            receiptTotalPaid += s.fee;
        }
    });

    const cgstPct = receiptIncludeGst ? Math.max(0, parseFloat(receiptCgstRate) || 0) : 0;
    const sgstPct = receiptIncludeGst ? Math.max(0, parseFloat(receiptSgstRate) || 0) : 0;
    const totalGstPct = cgstPct + sgstPct;

    const receiptTaxableSubtotal = receiptIncludeGst && receiptGstMode === 'inclusive'
        ? (totalGstPct > 0 ? receiptTotalCost / (1 + totalGstPct / 100) : receiptTotalCost)
        : receiptTotalCost;
    const receiptCgstAmount = receiptIncludeGst ? receiptTaxableSubtotal * (cgstPct / 100) : 0;
    const receiptSgstAmount = receiptIncludeGst ? receiptTaxableSubtotal * (sgstPct / 100) : 0;
    const receiptGrandTotal = !receiptIncludeGst
        ? receiptTotalCost
        : (receiptGstMode === 'inclusive'
            ? receiptTotalCost
            : receiptTaxableSubtotal + receiptCgstAmount + receiptSgstAmount);
    const receiptPaidWithGst = !receiptIncludeGst
        ? receiptTotalPaid
        : (receiptGstMode === 'inclusive'
            ? receiptTotalPaid
            : receiptTotalPaid * (1 + totalGstPct / 100));
    const receiptBalance = Math.max(0, receiptGrandTotal - receiptPaidWithGst);

    const formatINR = (val) => Number(val || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

    // Export Billing sessions logs to CSV
    const exportBillingCSV = () => {
        if (filteredSessions.length === 0) {
            alert('No records available to export for selected dates.');
            return;
        }

        const headers = ['Date', 'Patient Name', 'Therapy Type', 'Sessions Completed', 'Fee Amount (INR)', 'Payment Status'];
        const rows = [headers];

        filteredSessions.forEach(s => {
            rows.push([
                s.date,
                s.name,
                s.type,
                s.sessions,
                s.fee,
                s.status
            ]);
        });

        const csvContent = "data:text/csv;charset=utf-8," 
            + rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
        
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        const y = sessionYear || 'AllYears';
        const m = sessionMonth || 'AllMonths';
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `Physiyoga_Billing_${y}_${m}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleSharePortal = (phone) => {
        if (!phone || phone === 'N/A') {
            alert('Cannot share: Patient phone number is not registered.');
            return;
        }
        const portalUrl = `${window.location.origin}/dashboard/patient/${phone}`;
        navigator.clipboard.writeText(portalUrl)
            .then(() => alert(`Patient portal link copied to clipboard:\n${portalUrl}`))
            .catch(err => {
                console.error('Failed to copy link:', err);
                alert(`Patient Portal Link: ${portalUrl}`);
            });
    };

    return (
        <div>
            <div className="section-header">
                <div className="section-title">
                    <h1>Sessions & Payments Tracker</h1>
                    <p>Log clinical sessions, track treatments completed, and record outstanding bills.</p>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button className="btn-action btn-action-primary" onClick={openAddPatient} style={{ backgroundColor: 'var(--accent)' }}>
                        <span>+</span> Register New Patient
                    </button>
                    <button className="btn-action btn-action-primary" onClick={openAddSession}>
                        <span>+</span> Log Session / Payment
                    </button>
                </div>
            </div>

            {/* Global Stats */}
            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-label">Total Billed Sessions</div>
                    <div className="stat-value">{totalSessions}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Total Cash Collected</div>
                    <div className="stat-value teal">₹{totalPaid.toLocaleString()}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Pending Invoiced Bills</div>
                    <div className="stat-value gold">₹{totalPending.toLocaleString()}</div>
                </div>
            </div>

            {/* Subtab Navigation */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
                <button 
                    className={subtab === 'patients' ? 'btn-action btn-action-primary' : 'btn-action btn-action-outline'} 
                    onClick={() => setSubtab('patients')}
                >
                    Patients Overview
                </button>
                <button 
                    className={subtab === 'sessions' ? 'btn-action btn-action-primary' : 'btn-action btn-action-outline'} 
                    onClick={() => setSubtab('sessions')}
                >
                    All Sessions Logs
                </button>
            </div>

            {/* Panel 1: Patients Directory */}
            {subtab === 'patients' && (
                <div className="admin-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
                        <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px' }}>Patient Billing Directory</h3>
                        <input 
                            type="text" 
                            className="search-input" 
                            placeholder="Search patients..." 
                            value={patientSearch}
                            onChange={e => setPatientSearch(e.target.value)}
                        />
                    </div>
                    <div className="table-responsive">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>Patient Name</th>
                                    <th>Phone Number</th>
                                    <th>Start Date</th>
                                    <th style={{ textAlign: 'center' }}>Sessions (Done/Plan)</th>
                                    <th>Total Billed</th>
                                    <th>Total Paid</th>
                                    <th>Balance Due</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {Object.keys(patientAggregates)
                                    .filter(name => name.toLowerCase().includes(patientSearch.toLowerCase()))
                                    .map(name => {
                                        const agg = patientAggregates[name];
                                        return (
                                            <tr key={name}>
                                                <td style={{ fontWeight: 700, color: 'var(--secondary)' }}>{name}</td>
                                                <td>{agg.phone}</td>
                                                <td>{agg.start}</td>
                                                <td style={{ textAlign: 'center', fontWeight: 700 }}>{agg.sessions} / {agg.planned}</td>
                                                <td style={{ fontWeight: 600 }}>₹{agg.billed.toLocaleString()}</td>
                                                <td style={{ fontWeight: 700, color: '#15803d' }}>₹{agg.paid.toLocaleString()}</td>
                                                <td style={{ fontWeight: 700, color: agg.balance > 0 ? '#ef4444' : 'var(--secondary)' }}>
                                                    ₹{agg.balance.toLocaleString()}
                                                </td>
                                                <td style={{ display: 'flex', gap: '8px', alignItems: 'center', minWidth: '220px' }}>
                                                     <button 
                                                         title="Add Session" 
                                                         onClick={() => { openAddSession(); setSelPatient(name); }}
                                                         style={{ background: 'rgba(20, 184, 166, 0.08)', border: 'none', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '13px', cursor: 'pointer', transition: 'all 0.2s' }}
                                                     >
                                                         ➕
                                                     </button>
                                                     <button 
                                                         title="View Receipt" 
                                                         onClick={() => openReceipt(name)}
                                                         style={{ background: 'rgba(15, 23, 42, 0.04)', border: 'none', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '13px', cursor: 'pointer', transition: 'all 0.2s' }}
                                                     >
                                                         🧾
                                                     </button>
                                                     <button 
                                                         title="Copy Patient Share Link" 
                                                         onClick={() => handleSharePortal(agg.phone)}
                                                         style={{ background: 'rgba(20, 184, 166, 0.08)', border: 'none', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '13px', cursor: 'pointer', transition: 'all 0.2s', color: 'var(--accent)' }}
                                                     >
                                                         🔗
                                                     </button>
                                                     <button 
                                                         title="View Journey Profile" 
                                                         onClick={() => {
                                                             if (agg.phone && agg.phone !== 'N/A') {
                                                                 window.open(`/dashboard/patient/${agg.phone}`, '_blank');
                                                             } else {
                                                                 alert('Cannot view: Patient phone number is not registered.');
                                                             }
                                                         }}
                                                         style={{ background: 'rgba(59, 130, 246, 0.08)', border: 'none', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '13px', cursor: 'pointer', transition: 'all 0.2s' }}
                                                     >
                                                         👁️
                                                     </button>
                                                     <button 
                                                         title="Edit Profile" 
                                                         onClick={() => openEditPatient({ id: agg.id, name, phone: agg.phone, start: agg.start, planned: agg.planned })}
                                                         style={{ background: 'none', border: 'none', width: '28px', height: '28px', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '13px', cursor: 'pointer', color: 'var(--primary)' }}
                                                     >
                                                         ✏️
                                                     </button>
                                                     <button 
                                                         title="Delete Patient" 
                                                         onClick={() => handleDeletePatient(agg.id, name)}
                                                         style={{ background: 'none', border: 'none', width: '28px', height: '28px', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '13px', cursor: 'pointer', color: '#EF4444' }}
                                                     >
                                                         ❌
                                                     </button>
                                                </td>
                                            </tr>
                                        );
                                    })
                                }
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Panel 2: Sessions completed list */}
            {subtab === 'sessions' && (
                <div className="admin-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
                        <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px' }}>Completed Sessions Log</h3>
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <select className="search-input" style={{ padding: '10px', width: '105px', minWidth: 'auto' }} value={sessionYear} onChange={e => setSessionYear(e.target.value)}>
                                <option value="">All Years</option>
                                <option value="2026">2026</option>
                                <option value="2025">2025</option>
                                <option value="2024">2024</option>
                            </select>
                            <select className="search-input" style={{ padding: '10px', width: '125px', minWidth: 'auto' }} value={sessionMonth} onChange={e => setSessionMonth(e.target.value)}>
                                <option value="">All Months</option>
                                <option value="01">January</option>
                                <option value="02">February</option>
                                <option value="03">March</option>
                                <option value="04">April</option>
                                <option value="05">May</option>
                                <option value="06">June</option>
                                <option value="07">July</option>
                                <option value="08">August</option>
                                <option value="09">September</option>
                                <option value="10">October</option>
                                <option value="11">November</option>
                                <option value="12">December</option>
                            </select>
                            <input 
                                type="text" 
                                className="search-input" 
                                placeholder="Search sessions..." 
                                value={sessionSearch}
                                onChange={e => setSessionSearch(e.target.value)}
                            />
                            <button className="btn-action btn-action-outline" onClick={exportBillingCSV}>
                                <span>📥</span> Export CSV
                            </button>
                        </div>
                    </div>

                    <div className="table-responsive">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Patient Name</th>
                                    <th>Therapy Type</th>
                                    <th style={{ textAlign: 'center' }}>Sessions Count</th>
                                    <th>Fee Amount</th>
                                    <th>Billed Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredSessions.map(s => {
                                    const statusLabel = s.status === 'Paid' ?
                                        <span style={{ color: '#15803d', background: '#f0fdfa', padding: '3px 6px', borderRadius: '4px', fontWeight: 600, fontSize: '11px' }}>Paid</span> :
                                        <span style={{ color: '#b45309', background: '#fff7ed', padding: '3px 6px', borderRadius: '4px', fontWeight: 600, fontSize: '11px' }}>Pending</span>;

                                    return (
                                        <tr key={s.id}>
                                            <td style={{ fontWeight: 600 }}>{s.date}</td>
                                            <td style={{ fontWeight: 700 }}>{s.name}</td>
                                            <td>{s.type}</td>
                                            <td style={{ textAlign: 'center', fontWeight: 600 }}>{s.sessions}</td>
                                            <td style={{ fontWeight: 700, color: 'var(--secondary)' }}>₹{s.fee.toLocaleString()}</td>
                                            <td>{statusLabel}</td>
                                            <td>
                                                <button className="btn-action btn-action-teal" onClick={() => openEditSession(s)}>Edit</button>
                                                <button className="btn-action" style={{ color: '#ef4444', background: 'none' }} onClick={() => handleDeleteSession(s.id)}>Delete</button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Modal: Register Patient */}
            {isAddPatientOpen && (
                <div className="modal active">
                    <div className="modal-content" style={{ maxWidth: '500px' }}>
                        <button className="close-modal" onClick={() => setIsAddPatientOpen(false)}>&times;</button>
                        <h3 className="modal-title">Register New Patient</h3>
                        <form onSubmit={handleSaveNewPatient}>
                            <div className="form-group">
                                <label>Patient Name *</label>
                                <input type="text" className="search-input" style={{ width: '100%' }} value={newPatName} onChange={e => setNewPatName(e.target.value)} placeholder="e.g. Aditi Sharma" required />
                            </div>
                            <div className="form-group">
                                <label>Phone Number (Optional)</label>
                                <input type="tel" className="search-input" style={{ width: '100%' }} value={newPatPhone} onChange={e => setNewPatPhone(e.target.value)} placeholder="e.g. 9876543210" />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '20px' }}>
                                <div className="form-group">
                                    <label>Start Date</label>
                                    <input type="date" className="search-input" style={{ width: '100%' }} value={newPatStart} onChange={e => setNewPatStart(e.target.value)} required />
                                </div>
                                <div className="form-group">
                                    <label>Planned Sessions</label>
                                    <input type="number" className="search-input" style={{ width: '100%' }} value={newPatPlanned} onChange={e => setNewPatPlanned(e.target.value)} min="1" required />
                                </div>
                            </div>
                            <button type="submit" className="btn-action btn-action-primary" style={{ width: '100%', justifyContent: 'center' }}>Register Patient Profile</button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Record Session / Payment */}
            {isAddSessionOpen && (
                <div className="modal active">
                    <div className="modal-content" style={{ maxWidth: '500px' }}>
                        <button className="close-modal" onClick={() => setIsAddSessionOpen(false)}>&times;</button>
                        <h3 className="modal-title">Record Session Log</h3>
                        <form onSubmit={handleSaveNewSession}>
                            <div className="form-group">
                                <label>Select Patient *</label>
                                <select className="search-input" style={{ width: '100%', padding: '10px' }} value={selPatient} onChange={e => setSelPatient(e.target.value)} required>
                                    <option value="">-- Choose Patient --</option>
                                    {patients.map(p => (
                                        <option key={p.patient_name} value={p.patient_name}>{p.patient_name}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Session Date</label>
                                <input type="date" className="search-input" style={{ width: '100%' }} value={selDate} onChange={e => setSelDate(e.target.value)} required />
                            </div>
                            <div className="form-group">
                                <label>Therapy Session Type</label>
                                <select className="search-input" style={{ width: '100%', padding: '10px' }} value={selTherapy} onChange={e => setSelTherapy(e.target.value)} required>
                                    <option value="">-- Select Therapy Type --</option>
                                    {therapyTypes.map(t => (
                                        <option key={t} value={t}>{t}</option>
                                    ))}
                                    <option value="ADD_CUSTOM_TYPE">+ Add Custom Type...</option>
                                </select>
                            </div>

                            {selTherapy === 'ADD_CUSTOM_TYPE' && (
                                <div style={{ border: '1px solid var(--gray-light)', padding: '12px', borderRadius: '8px', marginBottom: '15px', backgroundColor: '#fafbfc' }}>
                                    <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)', display: 'block', marginBottom: '4px' }}>Enter Custom Therapy Name *</label>
                                    <input type="text" className="search-input" style={{ width: '100%' }} value={customTherapy} onChange={e => setCustomTherapy(e.target.value)} placeholder="e.g. Neurological Rehabilitation" required />
                                </div>
                            )}

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                                <div className="form-group">
                                    <label>Sessions Completed</label>
                                    <input type="number" className="search-input" style={{ width: '100%' }} value={selCount} onChange={e => setSelCount(e.target.value)} min="1" required />
                                </div>
                                <div className="form-group">
                                    <label>Total Fee (INR)</label>
                                    <input type="number" className="search-input" style={{ width: '100%' }} value={selFee} onChange={e => setSelFee(e.target.value)} placeholder="e.g. 1500" required />
                                </div>
                            </div>

                            <div className="form-group" style={{ marginBottom: '20px' }}>
                                <label>Payment Status</label>
                                <select className="search-input" style={{ width: '100%', padding: '10px' }} value={selStatus} onChange={e => setSelStatus(e.target.value)} required>
                                    <option value="Paid">Paid</option>
                                    <option value="Pending">Pending</option>
                                </select>
                            </div>
                            <button type="submit" className="btn-action btn-action-primary" style={{ width: '100%', justifyContent: 'center' }}>Log Session Invoice</button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Edit Patient Details */}
            {isEditPatientOpen && (
                <div className="modal active">
                    <div className="modal-content" style={{ maxWidth: '500px' }}>
                        <button className="close-modal" onClick={() => setIsEditPatientOpen(false)}>&times;</button>
                        <h3 className="modal-title">Edit Patient Details</h3>
                        <form onSubmit={handleSaveEditPatient}>
                            <div className="form-group">
                                <label>Patient Name *</label>
                                <input type="text" className="search-input" style={{ width: '100%' }} value={editPatName} onChange={e => setEditPatName(e.target.value)} required />
                            </div>
                            <div className="form-group">
                                <label>Phone Number (Optional)</label>
                                <input type="tel" className="search-input" style={{ width: '100%' }} value={editPatPhone} onChange={e => setEditPatPhone(e.target.value)} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '20px' }}>
                                <div className="form-group">
                                    <label>Start Date</label>
                                    <input type="date" className="search-input" style={{ width: '100%' }} value={editPatStart} onChange={e => setEditPatStart(e.target.value)} required />
                                </div>
                                <div className="form-group">
                                    <label>Planned Sessions</label>
                                    <input type="number" className="search-input" style={{ width: '100%' }} value={editPatPlanned} onChange={e => setEditPatPlanned(e.target.value)} min="1" required />
                                </div>
                            </div>
                            <button type="submit" className="btn-action btn-action-primary" style={{ width: '100%', justifyContent: 'center' }}>Save Patient Details</button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Edit Session Log */}
            {isEditSessionOpen && (
                <div className="modal active">
                    <div className="modal-content" style={{ maxWidth: '500px' }}>
                        <button className="close-modal" onClick={() => setIsEditSessionOpen(false)}>&times;</button>
                        <h3 className="modal-title">Edit Session Log</h3>
                        <form onSubmit={handleSaveEditSession}>
                            <div className="form-group">
                                <label>Patient Name</label>
                                <input type="text" className="search-input" style={{ width: '100%', background: '#f1f5f9' }} value={editSessionName} readOnly />
                            </div>
                            <div className="form-group">
                                <label>Session Date</label>
                                <input type="date" className="search-input" style={{ width: '100%' }} value={editSessionDate} onChange={e => setEditSessionDate(e.target.value)} required />
                            </div>
                            <div className="form-group">
                                <label>Therapy Session Type</label>
                                <select className="search-input" style={{ width: '100%', padding: '10px' }} value={editSessionType} onChange={e => setEditSessionType(e.target.value)} required>
                                    {therapyTypes.map(t => (
                                        <option key={t} value={t}>{t}</option>
                                    ))}
                                </select>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                                <div className="form-group">
                                    <label>Sessions Completed</label>
                                    <input type="number" className="search-input" style={{ width: '100%' }} value={editSessionCount} onChange={e => setEditSessionCount(e.target.value)} min="1" required />
                                </div>
                                <div className="form-group">
                                    <label>Fee (INR)</label>
                                    <input type="number" className="search-input" style={{ width: '100%' }} value={editSessionFee} onChange={e => setEditSessionFee(e.target.value)} required />
                                </div>
                            </div>
                            <div className="form-group" style={{ marginBottom: '20px' }}>
                                <label>Payment Status</label>
                                <select className="search-input" style={{ width: '100%', padding: '10px' }} value={editSessionStatus} onChange={e => setEditSessionStatus(e.target.value)} required>
                                    <option value="Paid">Paid</option>
                                    <option value="Pending">Pending</option>
                                </select>
                            </div>
                            <button type="submit" className="btn-action btn-action-primary" style={{ width: '100%', justifyContent: 'center' }}>Save Session Updates</button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Receipt Invoice / Printing */}
            {isReceiptOpen && receiptPatientName && (
                <div className="modal active" id="receipt-modal-root">
                    <div className="modal-content" style={{ maxWidth: '700px', padding: '24px' }}>
                        <button className="close-modal" onClick={() => setIsReceiptOpen(false)}>&times;</button>

                        {/* Manual Bill & GST Controls (Hidden when printing) */}
                        <div className="no-print invoice-controls-bar">
                            <div className="invoice-ctrl-field" style={{ flex: '1.3', minWidth: '160px' }}>
                                <label>Bill / Invoice Number (Manual)</label>
                                <input
                                    type="text"
                                    className="search-input"
                                    style={{ width: '100%', minWidth: 0, padding: '7px 10px', fontSize: '13px' }}
                                    value={receiptBillNo}
                                    onChange={e => setReceiptBillNo(e.target.value)}
                                    placeholder="e.g. PY-2026-001"
                                />
                            </div>
                            <div className="invoice-ctrl-field" style={{ justifyContent: 'center' }}>
                                <label>CGST / SGST</label>
                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '12.5px', fontWeight: 600, color: 'var(--secondary)', textTransform: 'none', letterSpacing: 0, padding: '6px 10px', background: '#fff', border: '1.5px solid var(--gray-light)', borderRadius: '8px' }}>
                                    <input
                                        type="checkbox"
                                        checked={receiptIncludeGst}
                                        onChange={e => setReceiptIncludeGst(e.target.checked)}
                                        style={{ width: '15px', height: '15px', accentColor: 'var(--primary)', cursor: 'pointer' }}
                                    />
                                    Include GST
                                </label>
                            </div>
                            {receiptIncludeGst && (
                                <>
                                    <div className="invoice-ctrl-field" style={{ width: '78px' }}>
                                        <label>CGST (%)</label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            min="0"
                                            className="search-input"
                                            style={{ width: '100%', minWidth: 0, padding: '7px 8px', fontSize: '13px' }}
                                            value={receiptCgstRate}
                                            onChange={e => setReceiptCgstRate(e.target.value)}
                                        />
                                    </div>
                                    <div className="invoice-ctrl-field" style={{ width: '78px' }}>
                                        <label>SGST (%)</label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            min="0"
                                            className="search-input"
                                            style={{ width: '100%', minWidth: 0, padding: '7px 8px', fontSize: '13px' }}
                                            value={receiptSgstRate}
                                            onChange={e => setReceiptSgstRate(e.target.value)}
                                        />
                                    </div>
                                    <div className="invoice-ctrl-field" style={{ flex: '1.1', minWidth: '145px' }}>
                                        <label>GST Calculation</label>
                                        <select
                                            className="search-input"
                                            style={{ width: '100%', minWidth: 0, padding: '7px 8px', fontSize: '13px' }}
                                            value={receiptGstMode}
                                            onChange={e => setReceiptGstMode(e.target.value)}
                                        >
                                            <option value="exclusive">Add GST on Fee</option>
                                            <option value="inclusive">GST Included in Fee</option>
                                        </select>
                                    </div>
                                </>
                            )}
                        </div>

                        <div className="invoice-card">
                            <div className="invoice-header">
                                <div style={{ maxWidth: '62%' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                                        <img
                                            src="/dashboard/images/logo_icon.png"
                                            alt="Physiyoga Logo"
                                            style={{ height: '46px', width: 'auto', objectFit: 'contain' }}
                                        />
                                        <div>
                                            <div className="invoice-logo" style={{ lineHeight: 1.1 }}>Physi<span>yoga</span></div>
                                            <p style={{ fontSize: '10px', color: 'var(--gray)', marginTop: '2px', fontWeight: 600 }}>
                                                Movement is <span style={{ color: 'var(--primary)' }}>Medicine</span>
                                            </p>
                                        </div>
                                    </div>
                                    <p style={{ fontSize: '11px', color: '#475569', lineHeight: 1.45, marginTop: '4px' }}>
                                        No 9, First Floor, Bharath Housing Society,<br />
                                        60 Feet Road, Thurahalli Rd, Near Gubbalala Lake,<br />
                                        Bengaluru, Karnataka 560061<br />
                                        Ph: +91 9606044310 | dr.swetha@physiyoga.in
                                    </p>
                                </div>
                                <div className="invoice-meta">
                                    <strong style={{ fontSize: '14px', color: 'var(--secondary)', letterSpacing: '0.4px' }}>
                                        {receiptIncludeGst ? 'TAX INVOICE / RECEIPT' : 'INVOICE / RECEIPT'}
                                    </strong><br />
                                    {receiptIncludeGst && (
                                        <>
                                            <span style={{ display: 'inline-block', marginTop: '4px', fontWeight: 700, color: 'var(--secondary)', background: '#fff7ed', border: '1px solid #fed7aa', padding: '2px 7px', borderRadius: '4px', fontSize: '11px' }}>
                                                GSTIN: 29PXXPS1750Q1ZS
                                            </span><br />
                                        </>
                                    )}
                                    <div style={{ marginTop: '6px' }}>
                                        Date: {new Date().toLocaleDateString('en-IN')}<br />
                                        Clinician: Dr. Swetha R. M. (PT)
                                    </div>
                                </div>
                            </div>

                            <div className="invoice-bill-to">
                                <h4>Patient Invoice Details</h4>
                                <div style={{ marginBottom: '4px', fontSize: '13.5px' }}>
                                    <strong>Bill No:</strong>{' '}
                                    <span style={{ fontWeight: 700, color: 'var(--secondary)' }}>
                                        {receiptBillNo.trim() || 'N/A'}
                                    </span>
                                </div>
                                <strong>Patient Name:</strong> {receiptPatientName}<br />
                                <strong>Mobile:</strong> {receiptPatient ? (receiptPatient.phone_number || 'N/A') : 'N/A'}<br />
                                <strong>Treatment Start:</strong> {receiptPatient ? (receiptPatient.start_date || 'N/A') : 'N/A'}<br />
                                <strong>Total Course:</strong> {receiptPatient ? (receiptPatient.planned_sessions || 10) : 10} sessions planned
                            </div>

                            <div className="table-responsive">
                                <table className="admin-table" style={{ fontSize: '12px' }}>
                                    <thead>
                                        <tr>
                                            <th>Date</th>
                                            <th>Therapy / Treatment Type</th>
                                            <th style={{ textAlign: 'center' }}>Sessions</th>
                                            <th>Fee Amount</th>
                                            <th>Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {receiptSessions.length === 0 ? (
                                            <tr>
                                                <td colSpan="5" style={{ textAlign: 'center', color: 'var(--gray)', padding: '15px' }}>
                                                    No logged sessions found.
                                                </td>
                                            </tr>
                                        ) : (
                                            receiptSessions.map(r => (
                                                <tr key={r.id}>
                                                    <td>{r.date}</td>
                                                    <td style={{ fontWeight: 600 }}>{r.type}</td>
                                                    <td style={{ textAlign: 'center' }}>{r.sessions}</td>
                                                    <td style={{ fontWeight: 600 }}>₹{formatINR(r.fee)}</td>
                                                    <td style={{ fontWeight: 700, color: r.status === 'Paid' ? '#15803d' : '#b45309' }}>
                                                        {r.status}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            <div className="invoice-summary-box">
                                <table className="invoice-summary-table" style={{ width: '310px' }}>
                                    <tbody>
                                        <tr>
                                            <td>Sessions Completed:</td>
                                            <td style={{ textAlign: 'right' }}>{receiptDoneCount}</td>
                                        </tr>
                                        {receiptIncludeGst ? (
                                            <>
                                                <tr>
                                                    <td>Taxable Subtotal:</td>
                                                    <td style={{ textAlign: 'right', fontWeight: 600 }}>₹{formatINR(receiptTaxableSubtotal)}</td>
                                                </tr>
                                                <tr>
                                                    <td>CGST ({cgstPct}%):</td>
                                                    <td style={{ textAlign: 'right', fontWeight: 600 }}>₹{formatINR(receiptCgstAmount)}</td>
                                                </tr>
                                                <tr>
                                                    <td>SGST ({sgstPct}%):</td>
                                                    <td style={{ textAlign: 'right', fontWeight: 600 }}>₹{formatINR(receiptSgstAmount)}</td>
                                                </tr>
                                                <tr className="total-row">
                                                    <td>Grand Total (incl. GST):</td>
                                                    <td style={{ textAlign: 'right' }}>₹{formatINR(receiptGrandTotal)}</td>
                                                </tr>
                                            </>
                                        ) : (
                                            <tr>
                                                <td>Total Course Cost:</td>
                                                <td style={{ textAlign: 'right', fontWeight: 600 }}>₹{formatINR(receiptGrandTotal)}</td>
                                            </tr>
                                        )}
                                        <tr>
                                            <td>Total Paid Amount:</td>
                                            <td style={{ textAlign: 'right', color: '#15803d', fontWeight: 700 }}>₹{formatINR(receiptPaidWithGst)}</td>
                                        </tr>
                                        <tr className="total-row">
                                            <td>Outstanding Due:</td>
                                            <td style={{ textAlign: 'right', color: receiptBalance > 0 ? '#ef4444' : '#15803d' }}>₹{formatINR(receiptBalance)}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            <div className="invoice-footer">
                                <p>Thank you for choosing Physiyoga Clinic to partner in your health and mobility journey.</p>
                                <p style={{ fontSize: '9.5px', color: 'var(--gray)', marginTop: '4px' }}>
                                    www.physiyoga.in | dr.swetha@physiyoga.in{receiptIncludeGst ? ' | GSTIN: 29PXXPS1750Q1ZS' : ''}
                                </p>
                            </div>
                        </div>

                        <div className="no-print" style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                            <button className="btn-action btn-action-outline" onClick={() => setIsReceiptOpen(false)}>Close Window</button>
                            <button className="btn-action btn-action-primary" onClick={() => window.print()}>🖨 Print Invoice / Save PDF</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
