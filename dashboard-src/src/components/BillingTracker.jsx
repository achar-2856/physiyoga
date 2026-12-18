import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabase';
import {
    DEFAULT_CLINIC_SETTINGS,
    fetchClinicSettings,
    formatBillNumber,
    incrementInvoiceSequence
} from '../utils/clinicSettings';
import { sendPaymentReminder, sendPortalLink } from '../utils/whatsapp';

const PAYMENT_MODES = ['UPI', 'Cash', 'Card', 'Bank Transfer'];
const REFERRAL_SOURCES = [
    'Walk-in / Direct',
    'Orthopaedic Doctor Referral',
    'Google Maps / Search',
    'Website Contact Form',
    'Instagram / Social Media',
    'Word of Mouth / Patient Referral',
    'Other'
];

export default function BillingTracker({ onOpenPatient }) {
    const [patients, setPatients] = useState([]);
    const [sessions, setSessions] = useState([]);
    const [invoices, setInvoices] = useState([]);
    const [clinicSettings, setClinicSettings] = useState(DEFAULT_CLINIC_SETTINGS);
    const [therapyTypes, setTherapyTypes] = useState([
        'Orthopedic Therapy', 'Spine Rehabilitation', 'Therapeutic Yoga Session', 'Dry Needling Treatment', 'Physiyoga'
    ]);

    // Active subtabs: 'patients', 'sessions', or 'invoices'
    const [subtab, setSubtab] = useState('patients');

    // Search and filter inputs
    const [patientSearch, setPatientSearch] = useState('');
    const [sessionSearch, setSessionSearch] = useState('');
    const [sessionYear, setSessionYear] = useState(String(new Date().getFullYear()));
    const [sessionMonth, setSessionMonth] = useState('');
    const [invoiceSearch, setInvoiceSearch] = useState('');
    const [invoiceYear, setInvoiceYear] = useState(String(new Date().getFullYear()));
    const [invoiceMonth, setInvoiceMonth] = useState('');

    // Modals visibility state
    const [isAddPatientOpen, setIsAddPatientOpen] = useState(false);
    const [isAddSessionOpen, setIsAddSessionOpen] = useState(false);
    const [isEditPatientOpen, setIsEditPatientOpen] = useState(false);
    const [isEditSessionOpen, setIsEditSessionOpen] = useState(false);
    const [isReceiptOpen, setIsReceiptOpen] = useState(false);

    // 1. New Patient form
    const [newPatName, setNewPatName] = useState('');
    const [newPatPhone, setNewPatPhone] = useState('');
    const [newPatStart, setNewPatStart] = useState('');
    const [newPatPlanned, setNewPatPlanned] = useState(10);
    const [newPatReferral, setNewPatReferral] = useState('Walk-in / Direct');
    const [newPatClinician, setNewPatClinician] = useState('Dr. Swetha R. M. (PT)');

    // 2. New Session form
    const [selPatient, setSelPatient] = useState('');
    const [selDate, setSelDate] = useState('');
    const [selTherapy, setSelTherapy] = useState('');
    const [customTherapy, setCustomTherapy] = useState('');
    const [selCount, setSelCount] = useState(1);
    const [selFee, setSelFee] = useState('');
    const [selStatus, setSelStatus] = useState('Paid');
    const [selPaymentMode, setSelPaymentMode] = useState('UPI');
    const [selClinician, setSelClinician] = useState('Dr. Swetha R. M. (PT)');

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
    const [editSessionPaymentMode, setEditSessionPaymentMode] = useState('UPI');
    const [editSessionClinician, setEditSessionClinician] = useState('Dr. Swetha R. M. (PT)');

    // 5. Receipt / GST Invoice modal details
    const [receiptPatientName, setReceiptPatientName] = useState('');
    const [receiptBillNo, setReceiptBillNo] = useState('');
    const [receiptIncludeGst, setReceiptIncludeGst] = useState(true);
    const [receiptCgstRate, setReceiptCgstRate] = useState(9);
    const [receiptSgstRate, setReceiptSgstRate] = useState(9);
    const [receiptGstMode, setReceiptGstMode] = useState('exclusive');
    const [receiptPaymentMode, setReceiptPaymentMode] = useState('UPI');
    const [receiptInvoiceDate, setReceiptInvoiceDate] = useState('');
    const [receiptCustomItems, setReceiptCustomItems] = useState(null); // non-null when reprinting a saved invoice
    const [receiptSavedFlag, setReceiptSavedFlag] = useState(false);
    const [savingInvoice, setSavingInvoice] = useState(false);

    const loadBillingData = useCallback(async () => {
        try {
            const cfg = await fetchClinicSettings();
            setClinicSettings(cfg);
            setSelClinician(cfg.clinicians?.[0] || 'Dr. Swetha R. M. (PT)');
            setNewPatClinician(cfg.clinicians?.[0] || 'Dr. Swetha R. M. (PT)');

            if (!supabase) return;

            const [
                { data: types },
                { data: pList },
                { data: sList },
                { data: invList }
            ] = await Promise.all([
                supabase.from('custom_therapy_types').select('type_name').order('type_name', { ascending: true }),
                supabase.from('billing_patients').select('*').order('patient_name', { ascending: true }),
                supabase.from('patient_sessions').select('*').order('session_date', { ascending: false }),
                supabase.from('clinic_invoices').select('*').order('invoice_date', { ascending: false })
            ]);

            if (types && types.length > 0) {
                const merged = new Set([
                    ...types.map(t => t.type_name),
                    ...(cfg.rate_card || []).map(r => r.therapy)
                ]);
                setTherapyTypes([...merged]);
            }

            setPatients(pList || []);
            setSessions((sList || []).map(r => ({
                id: r.id,
                date: r.session_date,
                name: r.patient_name,
                type: r.therapy_type,
                sessions: Number(r.sessions_count || 1),
                fee: Number(r.fee_amount || 0),
                status: r.status,
                payment_mode: r.payment_mode || 'UPI',
                clinician_name: r.clinician_name || 'Dr. Swetha R. M. (PT)'
            })));
            setInvoices(invList || []);
        } catch (err) {
            console.warn('Failed to load billing data:', err);
        }
    }, []);

    useEffect(() => {
        loadBillingData();
    }, [loadBillingData]);

    // Filter sessions
    const filteredSessions = sessions.filter(s => {
        const matchesYear = sessionYear ? (s.date || '').startsWith(sessionYear) : true;
        const matchesMonth = sessionMonth ? (s.date || '').substring(5, 7) === sessionMonth : true;
        const q = sessionSearch.trim().toLowerCase();
        const matchesSearch = !q ||
            (s.name || '').toLowerCase().includes(q) ||
            (s.type || '').toLowerCase().includes(q) ||
            (s.clinician_name || '').toLowerCase().includes(q);
        return matchesYear && matchesMonth && matchesSearch;
    });

    // Filter saved invoices
    const filteredInvoices = invoices.filter(inv => {
        const matchesYear = invoiceYear ? (inv.invoice_date || '').startsWith(invoiceYear) : true;
        const matchesMonth = invoiceMonth ? (inv.invoice_date || '').substring(5, 7) === invoiceMonth : true;
        const q = invoiceSearch.trim().toLowerCase();
        const matchesSearch = !q ||
            (inv.patient_name || '').toLowerCase().includes(q) ||
            (inv.bill_no || '').toLowerCase().includes(q);
        return matchesYear && matchesMonth && matchesSearch;
    });

    // Global stats from filtered sessions
    const totalSessions = filteredSessions.reduce((acc, s) => acc + s.sessions, 0);
    const totalPaid = filteredSessions.filter(s => s.status === 'Paid').reduce((acc, s) => acc + s.fee, 0);
    const totalPending = filteredSessions.filter(s => s.status !== 'Paid').reduce((acc, s) => acc + s.fee, 0);

    // Patient aggregate details
    const patientAggregates = {};
    patients.forEach(p => {
        patientAggregates[p.patient_name] = {
            id: p.id,
            phone: p.phone_number || 'N/A',
            start: p.start_date || 'N/A',
            planned: p.planned_sessions || 10,
            status: p.status || 'Active',
            clinician: p.assigned_clinician || 'Dr. Swetha R. M. (PT)',
            sessions: 0,
            billed: 0,
            paid: 0,
            balance: 0
        };
    });

    sessions.forEach(s => {
        if (!patientAggregates[s.name]) {
            patientAggregates[s.name] = {
                id: 'N/A',
                phone: 'N/A',
                start: 'N/A',
                planned: 10,
                status: 'Active',
                clinician: s.clinician_name || 'Dr. Swetha R. M. (PT)',
                sessions: 0,
                billed: 0,
                paid: 0,
                balance: 0
            };
        }
        const agg = patientAggregates[s.name];
        agg.sessions += s.sessions;
        agg.billed += s.fee;
        if (s.status === 'Paid') agg.paid += s.fee;
        else agg.balance += s.fee;
    });

    // New Patient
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
            planned_sessions: parseInt(newPatPlanned, 10) || 10,
            status: 'Active',
            referral_source: newPatReferral,
            assigned_clinician: newPatClinician
        };
        try {
            if (!supabase) throw new Error('Supabase client is not loaded.');
            const { error } = await supabase.from('billing_patients').insert([payload]);
            if (error) throw error;
            await loadBillingData();
        } catch (err) {
            alert('Failed to register patient: ' + err.message);
            return;
        }
        setIsAddPatientOpen(false);
        setNewPatName('');
        setNewPatPhone('');
    };

    // New Session
    const openAddSession = (preselectedPatient = '') => {
        setSelPatient(preselectedPatient);
        setSelDate(new Date().toISOString().split('T')[0]);
        setCustomTherapy('');
        setSelTherapy('');
        setSelCount(1);
        setSelFee('');
        setSelStatus('Paid');
        setSelPaymentMode('UPI');
        setIsAddSessionOpen(true);
    };

    const handleTherapyChange = (val) => {
        setSelTherapy(val);
        const match = (clinicSettings.rate_card || []).find(r => r.therapy === val);
        if (match && !selFee) {
            setSelFee(String(match.fee * (parseInt(selCount, 10) || 1)));
        }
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
            try {
                if (supabase) await supabase.from('custom_therapy_types').insert([{ type_name: therapyName }]);
            } catch { /* ignore duplicate */ }
        }

        const payload = {
            patient_name: selPatient,
            therapy_type: therapyName,
            sessions_count: parseInt(selCount, 10) || 1,
            fee_amount: parseInt(selFee, 10) || 0,
            status: selStatus,
            payment_mode: selPaymentMode,
            clinician_name: selClinician,
            session_date: selDate
        };

        try {
            if (!supabase) throw new Error('Supabase client not configured.');
            const { error } = await supabase.from('patient_sessions').insert([payload]);
            if (error) throw error;
            await loadBillingData();
        } catch (err) {
            alert('Failed to save session: ' + err.message);
            return;
        }
        setIsAddSessionOpen(false);
        setSelPatient('');
        setSelFee('');
        setSelCount(1);
    };

    // Edit Patient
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
            if (supabase && editPatId !== 'N/A') {
                const { error } = await supabase
                    .from('billing_patients')
                    .update({
                        patient_name: editPatName.trim(),
                        phone_number: editPatPhone.trim() || null,
                        start_date: editPatStart,
                        planned_sessions: parseInt(editPatPlanned, 10) || 10
                    })
                    .eq('id', editPatId);
                if (error) throw error;

                if (editPatOldName !== editPatName.trim()) {
                    await supabase
                        .from('patient_sessions')
                        .update({ patient_name: editPatName.trim() })
                        .eq('patient_name', editPatOldName);
                }
                await loadBillingData();
            }
        } catch (err) {
            alert('Failed to update patient: ' + err.message);
        }
        setIsEditPatientOpen(false);
    };

    const handleDeletePatient = async (patientId, name) => {
        if (!confirm(`Are you sure you want to delete patient "${name}"? This will also permanently delete all of their logged treatment sessions.`)) return;
        try {
            if (supabase && patientId !== 'N/A') {
                const { error } = await supabase.from('billing_patients').delete().eq('id', patientId);
                if (error) throw error;
                await supabase.from('patient_sessions').delete().eq('patient_name', name);
                await loadBillingData();
            }
        } catch (err) {
            alert('Delete failed: ' + err.message);
        }
    };

    // Edit Session
    const openEditSession = (s) => {
        setEditSessionId(s.id);
        setEditSessionName(s.name);
        setEditSessionDate(s.date);
        setEditSessionType(s.type);
        setEditSessionCount(s.sessions);
        setEditSessionFee(s.fee);
        setEditSessionStatus(s.status);
        setEditSessionPaymentMode(s.payment_mode || 'UPI');
        setEditSessionClinician(s.clinician_name || 'Dr. Swetha R. M. (PT)');
        setIsEditSessionOpen(true);
    };

    const handleSaveEditSession = async (e) => {
        e.preventDefault();
        try {
            if (supabase) {
                const { error } = await supabase
                    .from('patient_sessions')
                    .update({
                        session_date: editSessionDate,
                        therapy_type: editSessionType,
                        sessions_count: parseInt(editSessionCount, 10) || 1,
                        fee_amount: parseInt(editSessionFee, 10) || 0,
                        status: editSessionStatus,
                        payment_mode: editSessionPaymentMode,
                        clinician_name: editSessionClinician
                    })
                    .eq('id', editSessionId);
                if (error) throw error;
                await loadBillingData();
            }
        } catch (err) {
            alert('Failed to update session: ' + err.message);
        }
        setIsEditSessionOpen(false);
    };

    const handleDeleteSession = async (sessionId) => {
        if (!confirm('Are you sure you want to delete this session log record?')) return;
        try {
            if (supabase) {
                const { error } = await supabase.from('patient_sessions').delete().eq('id', sessionId);
                if (error) throw error;
                await loadBillingData();
            }
        } catch (err) {
            alert('Delete failed: ' + err.message);
        }
    };

    // Open New Printable GST Receipt Modal for a Patient
    const openReceipt = (patientName) => {
        setReceiptPatientName(patientName);
        setReceiptBillNo(formatBillNumber(clinicSettings.invoice_prefix, clinicSettings.next_invoice_seq));
        setReceiptIncludeGst(true);
        setReceiptCgstRate(clinicSettings.default_cgst ?? 9);
        setReceiptSgstRate(clinicSettings.default_sgst ?? 9);
        setReceiptGstMode('exclusive');
        setReceiptPaymentMode('UPI');
        setReceiptInvoiceDate(new Date().toISOString().split('T')[0]);
        setReceiptCustomItems(null);
        setReceiptSavedFlag(false);
        setIsReceiptOpen(true);
    };

    // Open Saved Historical Invoice for Re-printing
    const openSavedInvoice = (inv) => {
        setReceiptPatientName(inv.patient_name);
        setReceiptBillNo(inv.bill_no);
        setReceiptIncludeGst(!!inv.include_gst);
        setReceiptCgstRate(Number(inv.cgst_rate ?? 9));
        setReceiptSgstRate(Number(inv.sgst_rate ?? 9));
        setReceiptGstMode(inv.gst_mode || 'exclusive');
        setReceiptPaymentMode(inv.payment_mode || 'UPI');
        setReceiptInvoiceDate(inv.invoice_date || new Date().toISOString().split('T')[0]);
        setReceiptCustomItems(Array.isArray(inv.items_json) ? inv.items_json : []);
        setReceiptSavedFlag(true);
        setIsReceiptOpen(true);
    };

    const handleDeleteInvoice = async (invId) => {
        if (!confirm('Delete this saved invoice from the ledger?')) return;
        if (!supabase) return;
        await supabase.from('clinic_invoices').delete().eq('id', invId);
        await loadBillingData();
    };

    // Receipt calculated fields
    const receiptPatient = patients.find(p => p.patient_name === receiptPatientName);
    const receiptSessions = receiptCustomItems !== null
        ? receiptCustomItems
        : sessions.filter(s => s.name === receiptPatientName);

    let receiptDoneCount = 0;
    let receiptTotalCost = 0;
    let receiptTotalPaid = 0;
    receiptSessions.forEach(s => {
        receiptDoneCount += Number(s.sessions || 1);
        receiptTotalCost += Number(s.fee || 0);
        if (s.status === 'Paid') receiptTotalPaid += Number(s.fee || 0);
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

    const handleSaveInvoiceToLedger = async () => {
        if (!supabase || !receiptBillNo.trim()) {
            alert('Please enter a valid Bill Number before saving.');
            return;
        }
        setSavingInvoice(true);
        try {
            const payload = {
                bill_no: receiptBillNo.trim(),
                invoice_date: receiptInvoiceDate || new Date().toISOString().split('T')[0],
                patient_name: receiptPatientName,
                phone_number: receiptPatient?.phone_number || null,
                include_gst: receiptIncludeGst,
                cgst_rate: cgstPct,
                sgst_rate: sgstPct,
                gst_mode: receiptGstMode,
                taxable_subtotal: Number(receiptTaxableSubtotal.toFixed(2)),
                cgst_amount: Number(receiptCgstAmount.toFixed(2)),
                sgst_amount: Number(receiptSgstAmount.toFixed(2)),
                grand_total: Number(receiptGrandTotal.toFixed(2)),
                paid_amount: Number(receiptPaidWithGst.toFixed(2)),
                balance_due: Number(receiptBalance.toFixed(2)),
                payment_mode: receiptPaymentMode,
                clinician_name: receiptPatient?.assigned_clinician || clinicSettings.clinicians?.[0] || 'Dr. Swetha R. M. (PT)',
                items_json: receiptSessions
            };

            const { error } = await supabase
                .from('clinic_invoices')
                .upsert([payload], { onConflict: 'bill_no' });
            if (error) throw error;

            // Advance sequence number if this was a newly issued bill matching the auto-generated sequence
            const autoTag = formatBillNumber(clinicSettings.invoice_prefix, clinicSettings.next_invoice_seq);
            if (!receiptSavedFlag && receiptBillNo.trim() === autoTag) {
                await incrementInvoiceSequence(clinicSettings.next_invoice_seq);
            }

            setReceiptSavedFlag(true);
            await loadBillingData();
            alert(`Invoice ${payload.bill_no} saved to the GST Ledger!`);
        } catch (err) {
            alert('Failed to save invoice: ' + (err.message || 'Unknown error'));
        } finally {
            setSavingInvoice(false);
        }
    };

    // Export Sessions CSV
    const exportBillingCSV = () => {
        if (filteredSessions.length === 0) {
            alert('No records available to export for selected dates.');
            return;
        }
        const headers = ['Date', 'Patient Name', 'Therapy Type', 'Clinician', 'Sessions', 'Fee Amount (INR)', 'Payment Mode', 'Status'];
        const rows = [headers, ...filteredSessions.map(s => [s.date, s.name, s.type, s.clinician_name, s.sessions, s.fee, s.payment_mode, s.status])];
        downloadCSV(rows, `Physiyoga_Sessions_${sessionYear || 'All'}_${sessionMonth || 'All'}.csv`);
    };

    // Export Monthly GST Ledger CSV for CA Filing
    const exportGSTLedgerCSV = () => {
        if (filteredInvoices.length === 0) {
            alert('No saved invoices available for selected dates.');
            return;
        }
        const headers = [
            'Bill No', 'Invoice Date', 'Patient Name', 'Phone', 'Payment Mode',
            'GST Applied', 'Taxable Value (INR)', 'CGST %', 'CGST Amt (INR)',
            'SGST %', 'SGST Amt (INR)', 'Grand Total (INR)', 'Paid (INR)', 'Balance Due (INR)'
        ];
        const rows = [
            headers,
            ...filteredInvoices.map(inv => [
                inv.bill_no, inv.invoice_date, inv.patient_name, inv.phone_number || '', inv.payment_mode || 'UPI',
                inv.include_gst ? 'Yes' : 'No', inv.taxable_subtotal, inv.cgst_rate, inv.cgst_amount,
                inv.sgst_rate, inv.sgst_amount, inv.grand_total, inv.paid_amount, inv.balance_due
            ])
        ];
        downloadCSV(rows, `Physiyoga_GST_Report_${invoiceYear || 'All'}_${invoiceMonth || 'All'}.csv`);
    };

    const downloadCSV = (rows, filename) => {
        const csvContent = 'data:text/csv;charset=utf-8,' +
            rows.map(r => r.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
        const link = document.createElement('a');
        link.setAttribute('href', encodeURI(csvContent));
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleSharePortal = (phone) => {
        if (!phone || phone === 'N/A') {
            alert('Cannot share: Patient phone number is not registered.');
            return;
        }
        const portalUrl = `${window.location.origin}/dashboard/patient/${encodeURIComponent(phone)}`;
        navigator.clipboard.writeText(portalUrl)
            .then(() => alert(`Patient portal link copied to clipboard:\n${portalUrl}`))
            .catch(() => prompt('Patient Portal Link:', portalUrl));
    };

    const clinicians = clinicSettings.clinicians || ['Dr. Swetha R. M. (PT)'];

    return (
        <div>
            <div className="section-header">
                <div className="section-title">
                    <h1>Sessions, Billing &amp; GST Ledger</h1>
                    <p>Manage patients, log treatments, issue GST tax invoices, and export monthly CA reports.</p>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button type="button" className="btn-action btn-action-primary" onClick={openAddPatient} style={{ backgroundColor: 'var(--accent)' }}>
                        <span>+</span> Register Patient
                    </button>
                    <button type="button" className="btn-action btn-action-primary" onClick={() => openAddSession('')}>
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
                    <div className="stat-value teal">₹{totalPaid.toLocaleString('en-IN')}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Pending Invoiced Bills</div>
                    <div className="stat-value gold">₹{totalPending.toLocaleString('en-IN')}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Saved GST Invoices</div>
                    <div className="stat-value" style={{ color: 'var(--secondary)' }}>{invoices.length}</div>
                </div>
            </div>

            {/* Subtab Navigation */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap' }}>
                <button type="button" className={subtab === 'patients' ? 'btn-action btn-action-primary' : 'btn-action btn-action-outline'} onClick={() => setSubtab('patients')}>
                    👥 Patients Overview
                </button>
                <button type="button" className={subtab === 'sessions' ? 'btn-action btn-action-primary' : 'btn-action btn-action-outline'} onClick={() => setSubtab('sessions')}>
                    📋 All Sessions Logs
                </button>
                <button type="button" className={subtab === 'invoices' ? 'btn-action btn-action-primary' : 'btn-action btn-action-outline'} onClick={() => setSubtab('invoices')}>
                    🧾 Saved Invoices &amp; GST Ledger ({invoices.length})
                </button>
            </div>

            {/* Panel 1: Patients Directory */}
            {subtab === 'patients' && (
                <div className="admin-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
                        <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px' }}>Patient CRM &amp; Billing Directory</h3>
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
                                    <th>Status</th>
                                    <th>Phone</th>
                                    <th style={{ textAlign: 'center' }}>Sessions</th>
                                    <th>Billed</th>
                                    <th>Paid</th>
                                    <th>Balance</th>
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
                                                <td>
                                                    <span
                                                        style={{ fontWeight: 700, color: 'var(--secondary)', cursor: onOpenPatient ? 'pointer' : 'default', textDecoration: onOpenPatient ? 'underline' : 'none' }}
                                                        onClick={() => onOpenPatient && onOpenPatient(name)}
                                                        title="Open Patient 360° Profile"
                                                    >
                                                        {name}
                                                    </span>
                                                    <div style={{ fontSize: '11px', color: 'var(--gray)' }}>{agg.clinician}</div>
                                                </td>
                                                <td>
                                                    <span className={`file-badge ${agg.status === 'Active' ? 'badge-teal' : agg.status === 'Discharged' ? '' : 'badge-gold'}`}>
                                                        {agg.status}
                                                    </span>
                                                </td>
                                                <td>{agg.phone}</td>
                                                <td style={{ textAlign: 'center', fontWeight: 700 }}>{agg.sessions} / {agg.planned}</td>
                                                <td style={{ fontWeight: 600 }}>₹{agg.billed.toLocaleString('en-IN')}</td>
                                                <td style={{ fontWeight: 700, color: '#15803d' }}>₹{agg.paid.toLocaleString('en-IN')}</td>
                                                <td style={{ fontWeight: 700, color: agg.balance > 0 ? '#ef4444' : 'var(--secondary)' }}>
                                                    ₹{agg.balance.toLocaleString('en-IN')}
                                                </td>
                                                <td style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', minWidth: '250px' }}>
                                                    {onOpenPatient && (
                                                        <button type="button" title="Open Patient 360° & Home Exercises" onClick={() => onOpenPatient(name)} className="btn-action btn-action-teal" style={{ padding: '5px 8px', fontSize: '11px' }}>
                                                            👤 360°
                                                        </button>
                                                    )}
                                                    <button type="button" title="Log Session" onClick={() => openAddSession(name)} style={{ background: 'rgba(20, 184, 166, 0.1)', border: 'none', width: '30px', height: '30px', borderRadius: '50%', cursor: 'pointer' }}>➕</button>
                                                    <button type="button" title="Generate GST Invoice / Receipt" onClick={() => openReceipt(name)} style={{ background: 'rgba(15, 23, 42, 0.06)', border: 'none', width: '30px', height: '30px', borderRadius: '50%', cursor: 'pointer' }}>🧾</button>
                                                    <button
                                                        type="button"
                                                        title={agg.balance > 0 ? 'Send WhatsApp Payment Reminder' : 'Send Patient Portal via WhatsApp'}
                                                        onClick={() => agg.balance > 0
                                                            ? sendPaymentReminder({ phone: agg.phone, name, balance: agg.balance, templates: clinicSettings.whatsapp_templates })
                                                            : sendPortalLink({ phone: agg.phone, name, templates: clinicSettings.whatsapp_templates })
                                                        }
                                                        style={{ background: '#dcfce7', border: 'none', width: '30px', height: '30px', borderRadius: '50%', cursor: 'pointer' }}
                                                    >
                                                        💬
                                                    </button>
                                                    <button type="button" title="Copy Patient Portal Link" onClick={() => handleSharePortal(agg.phone)} style={{ background: 'rgba(59, 130, 246, 0.1)', border: 'none', width: '30px', height: '30px', borderRadius: '50%', cursor: 'pointer' }}>🔗</button>
                                                    <button type="button" title="Edit Patient" onClick={() => openEditPatient({ id: agg.id, name, phone: agg.phone, start: agg.start, planned: agg.planned })} style={{ background: 'none', border: 'none', width: '26px', height: '26px', cursor: 'pointer' }}>✏️</button>
                                                    <button type="button" title="Delete Patient" onClick={() => handleDeletePatient(agg.id, name)} style={{ background: 'none', border: 'none', width: '26px', height: '26px', cursor: 'pointer' }}>❌</button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Panel 2: Sessions Logs */}
            {subtab === 'sessions' && (
                <div className="admin-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
                        <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px' }}>Completed Sessions Log</h3>
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <select className="search-input" style={{ padding: '10px', width: '105px', minWidth: 'auto' }} value={sessionYear} onChange={e => setSessionYear(e.target.value)}>
                                <option value="">All Years</option>
                                <option value="2027">2027</option>
                                <option value="2026">2026</option>
                                <option value="2025">2025</option>
                            </select>
                            <select className="search-input" style={{ padding: '10px', width: '125px', minWidth: 'auto' }} value={sessionMonth} onChange={e => setSessionMonth(e.target.value)}>
                                <option value="">All Months</option>
                                {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((m, idx) => (
                                    <option key={m} value={m}>{new Date(2026, idx, 1).toLocaleString('default', { month: 'long' })}</option>
                                ))}
                            </select>
                            <input type="text" className="search-input" placeholder="Search sessions..." value={sessionSearch} onChange={e => setSessionSearch(e.target.value)} />
                            <button type="button" className="btn-action btn-action-outline" onClick={exportBillingCSV}>
                                <span>📥</span> Export CSV
                            </button>
                        </div>
                    </div>

                    <div className="table-responsive">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Patient</th>
                                    <th>Therapy &amp; Clinician</th>
                                    <th style={{ textAlign: 'center' }}>Sessions</th>
                                    <th>Fee</th>
                                    <th>Mode</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredSessions.map(s => (
                                    <tr key={s.id}>
                                        <td style={{ fontWeight: 600 }}>{s.date}</td>
                                        <td style={{ fontWeight: 700 }}>{s.name}</td>
                                        <td>
                                            <div>{s.type}</div>
                                            <div style={{ fontSize: '11px', color: 'var(--gray)' }}>{s.clinician_name}</div>
                                        </td>
                                        <td style={{ textAlign: 'center', fontWeight: 600 }}>{s.sessions}</td>
                                        <td style={{ fontWeight: 700, color: 'var(--secondary)' }}>₹{s.fee.toLocaleString('en-IN')}</td>
                                        <td><span className="file-badge">{s.payment_mode}</span></td>
                                        <td>
                                            <span style={{ color: s.status === 'Paid' ? '#15803d' : '#b45309', background: s.status === 'Paid' ? '#f0fdfa' : '#fff7ed', padding: '3px 7px', borderRadius: '4px', fontWeight: 600, fontSize: '11px' }}>
                                                {s.status}
                                            </span>
                                        </td>
                                        <td style={{ display: 'flex', gap: '6px' }}>
                                            <button type="button" className="btn-action btn-action-teal" style={{ padding: '5px 10px', fontSize: '12px' }} onClick={() => openEditSession(s)}>Edit</button>
                                            <button type="button" className="btn-action" style={{ padding: '5px 8px', fontSize: '12px', color: '#ef4444', background: 'none' }} onClick={() => handleDeleteSession(s.id)}>Delete</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Panel 3: Saved GST Invoices Ledger */}
            {subtab === 'invoices' && (
                <div className="admin-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
                        <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px' }}>Saved GST Invoice Ledger</h3>
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <select className="search-input" style={{ padding: '10px', width: '105px', minWidth: 'auto' }} value={invoiceYear} onChange={e => setInvoiceYear(e.target.value)}>
                                <option value="">All Years</option>
                                <option value="2027">2027</option>
                                <option value="2026">2026</option>
                                <option value="2025">2025</option>
                            </select>
                            <select className="search-input" style={{ padding: '10px', width: '125px', minWidth: 'auto' }} value={invoiceMonth} onChange={e => setInvoiceMonth(e.target.value)}>
                                <option value="">All Months</option>
                                {['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((m, idx) => (
                                    <option key={m} value={m}>{new Date(2026, idx, 1).toLocaleString('default', { month: 'long' })}</option>
                                ))}
                            </select>
                            <input type="text" className="search-input" placeholder="Search bill no or patient..." value={invoiceSearch} onChange={e => setInvoiceSearch(e.target.value)} />
                            <button type="button" className="btn-action btn-action-primary" onClick={exportGSTLedgerCSV}>
                                <span>📥</span> Export CA GST CSV
                            </button>
                        </div>
                    </div>

                    <div className="table-responsive">
                        <table className="admin-table" style={{ fontSize: '13px' }}>
                            <thead>
                                <tr>
                                    <th>Bill No</th>
                                    <th>Date</th>
                                    <th>Patient</th>
                                    <th>Mode</th>
                                    <th>Taxable</th>
                                    <th>CGST + SGST</th>
                                    <th>Grand Total</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredInvoices.length === 0 ? (
                                    <tr>
                                        <td colSpan="8" style={{ textAlign: 'center', color: 'var(--gray)', padding: '26px' }}>
                                            No saved invoices yet. Open any patient&apos;s receipt (🧾) and click <strong>Save to Ledger</strong> to archive bills here.
                                        </td>
                                    </tr>
                                ) : filteredInvoices.map(inv => (
                                    <tr key={inv.id}>
                                        <td style={{ fontWeight: 700, color: 'var(--secondary)' }}>{inv.bill_no}</td>
                                        <td>{inv.invoice_date}</td>
                                        <td style={{ fontWeight: 600 }}>{inv.patient_name}</td>
                                        <td><span className="file-badge">{inv.payment_mode || 'UPI'}</span></td>
                                        <td>₹{formatINR(inv.taxable_subtotal)}</td>
                                        <td>
                                            {inv.include_gst
                                                ? `₹${formatINR(Number(inv.cgst_amount || 0) + Number(inv.sgst_amount || 0))} (${inv.cgst_rate}%+${inv.sgst_rate}%)`
                                                : <span style={{ color: 'var(--gray)' }}>No GST</span>}
                                        </td>
                                        <td style={{ fontWeight: 700 }}>₹{formatINR(inv.grand_total)}</td>
                                        <td style={{ display: 'flex', gap: '6px' }}>
                                            <button type="button" className="btn-action btn-action-teal" style={{ padding: '5px 10px', fontSize: '12px' }} onClick={() => openSavedInvoice(inv)}>🖨 Reprint</button>
                                            <button type="button" className="btn-action" style={{ padding: '5px 8px', fontSize: '12px', color: '#ef4444', background: 'none' }} onClick={() => handleDeleteInvoice(inv.id)}>Delete</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Modal: Register Patient */}
            {isAddPatientOpen && (
                <div className="modal active">
                    <div className="modal-content" style={{ maxWidth: '520px' }}>
                        <button type="button" className="close-modal" onClick={() => setIsAddPatientOpen(false)}>&times;</button>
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
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                                <div className="form-group">
                                    <label>Referral Source</label>
                                    <select className="search-input" style={{ width: '100%', minWidth: 0 }} value={newPatReferral} onChange={e => setNewPatReferral(e.target.value)}>
                                        {REFERRAL_SOURCES.map(r => <option key={r} value={r}>{r}</option>)}
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label>Assigned Clinician</label>
                                    <select className="search-input" style={{ width: '100%', minWidth: 0 }} value={newPatClinician} onChange={e => setNewPatClinician(e.target.value)}>
                                        {clinicians.map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>
                                <div className="form-group">
                                    <label>Start Date</label>
                                    <input type="date" className="search-input" style={{ width: '100%', minWidth: 0 }} value={newPatStart} onChange={e => setNewPatStart(e.target.value)} required />
                                </div>
                                <div className="form-group">
                                    <label>Planned Sessions</label>
                                    <input type="number" className="search-input" style={{ width: '100%', minWidth: 0 }} value={newPatPlanned} onChange={e => setNewPatPlanned(e.target.value)} min="1" required />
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
                    <div className="modal-content" style={{ maxWidth: '520px' }}>
                        <button type="button" className="close-modal" onClick={() => setIsAddSessionOpen(false)}>&times;</button>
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
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                                <div className="form-group">
                                    <label>Session Date</label>
                                    <input type="date" className="search-input" style={{ width: '100%', minWidth: 0 }} value={selDate} onChange={e => setSelDate(e.target.value)} required />
                                </div>
                                <div className="form-group">
                                    <label>Clinician</label>
                                    <select className="search-input" style={{ width: '100%', minWidth: 0 }} value={selClinician} onChange={e => setSelClinician(e.target.value)}>
                                        {clinicians.map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="form-group">
                                <label>Therapy Session Type</label>
                                <select className="search-input" style={{ width: '100%', padding: '10px' }} value={selTherapy} onChange={e => handleTherapyChange(e.target.value)} required>
                                    <option value="">-- Select Therapy Type --</option>
                                    {therapyTypes.map(t => <option key={t} value={t}>{t}</option>)}
                                    <option value="ADD_CUSTOM_TYPE">+ Add Custom Type...</option>
                                </select>
                            </div>
                            {selTherapy === 'ADD_CUSTOM_TYPE' && (
                                <div style={{ border: '1px solid var(--gray-light)', padding: '12px', borderRadius: '8px', marginBottom: '14px', backgroundColor: '#fafbfc' }}>
                                    <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)', display: 'block', marginBottom: '4px' }}>Enter Custom Therapy Name *</label>
                                    <input type="text" className="search-input" style={{ width: '100%' }} value={customTherapy} onChange={e => setCustomTherapy(e.target.value)} placeholder="e.g. Neurological Rehabilitation" required />
                                </div>
                            )}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                                <div className="form-group">
                                    <label>Sessions Completed</label>
                                    <input type="number" className="search-input" style={{ width: '100%', minWidth: 0 }} value={selCount} onChange={e => setSelCount(e.target.value)} min="1" required />
                                </div>
                                <div className="form-group">
                                    <label>Total Fee for Row (INR)</label>
                                    <input type="number" className="search-input" style={{ width: '100%', minWidth: 0 }} value={selFee} onChange={e => setSelFee(e.target.value)} placeholder="e.g. 1500" required />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>
                                <div className="form-group">
                                    <label>Payment Status</label>
                                    <select className="search-input" style={{ width: '100%', minWidth: 0 }} value={selStatus} onChange={e => setSelStatus(e.target.value)} required>
                                        <option value="Paid">Paid</option>
                                        <option value="Pending">Pending</option>
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label>Payment Mode</label>
                                    <select className="search-input" style={{ width: '100%', minWidth: 0 }} value={selPaymentMode} onChange={e => setSelPaymentMode(e.target.value)}>
                                        {PAYMENT_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                                    </select>
                                </div>
                            </div>
                            <button type="submit" className="btn-action btn-action-primary" style={{ width: '100%', justifyContent: 'center' }}>Log Session</button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Edit Patient */}
            {isEditPatientOpen && (
                <div className="modal active">
                    <div className="modal-content" style={{ maxWidth: '500px' }}>
                        <button type="button" className="close-modal" onClick={() => setIsEditPatientOpen(false)}>&times;</button>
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
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>
                                <div className="form-group">
                                    <label>Start Date</label>
                                    <input type="date" className="search-input" style={{ width: '100%', minWidth: 0 }} value={editPatStart} onChange={e => setEditPatStart(e.target.value)} required />
                                </div>
                                <div className="form-group">
                                    <label>Planned Sessions</label>
                                    <input type="number" className="search-input" style={{ width: '100%', minWidth: 0 }} value={editPatPlanned} onChange={e => setEditPatPlanned(e.target.value)} min="1" required />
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
                        <button type="button" className="close-modal" onClick={() => setIsEditSessionOpen(false)}>&times;</button>
                        <h3 className="modal-title">Edit Session Log</h3>
                        <form onSubmit={handleSaveEditSession}>
                            <div className="form-group">
                                <label>Patient Name</label>
                                <input type="text" className="search-input" style={{ width: '100%', background: '#f1f5f9' }} value={editSessionName} readOnly />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                                <div className="form-group">
                                    <label>Session Date</label>
                                    <input type="date" className="search-input" style={{ width: '100%', minWidth: 0 }} value={editSessionDate} onChange={e => setEditSessionDate(e.target.value)} required />
                                </div>
                                <div className="form-group">
                                    <label>Clinician</label>
                                    <select className="search-input" style={{ width: '100%', minWidth: 0 }} value={editSessionClinician} onChange={e => setEditSessionClinician(e.target.value)}>
                                        {clinicians.map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div className="form-group">
                                <label>Therapy Session Type</label>
                                <select className="search-input" style={{ width: '100%', padding: '10px' }} value={editSessionType} onChange={e => setEditSessionType(e.target.value)} required>
                                    {therapyTypes.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                                <div className="form-group">
                                    <label>Sessions Completed</label>
                                    <input type="number" className="search-input" style={{ width: '100%', minWidth: 0 }} value={editSessionCount} onChange={e => setEditSessionCount(e.target.value)} min="1" required />
                                </div>
                                <div className="form-group">
                                    <label>Total Fee (INR)</label>
                                    <input type="number" className="search-input" style={{ width: '100%', minWidth: 0 }} value={editSessionFee} onChange={e => setEditSessionFee(e.target.value)} required />
                                </div>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>
                                <div className="form-group">
                                    <label>Payment Status</label>
                                    <select className="search-input" style={{ width: '100%', minWidth: 0 }} value={editSessionStatus} onChange={e => setEditSessionStatus(e.target.value)} required>
                                        <option value="Paid">Paid</option>
                                        <option value="Pending">Pending</option>
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label>Payment Mode</label>
                                    <select className="search-input" style={{ width: '100%', minWidth: 0 }} value={editSessionPaymentMode} onChange={e => setEditSessionPaymentMode(e.target.value)}>
                                        {PAYMENT_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                                    </select>
                                </div>
                            </div>
                            <button type="submit" className="btn-action btn-action-primary" style={{ width: '100%', justifyContent: 'center' }}>Save Session Updates</button>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal: Receipt / GST Tax Invoice */}
            {isReceiptOpen && receiptPatientName && (
                <div className="modal active" id="receipt-modal-root">
                    <div className="modal-content" style={{ maxWidth: '720px', padding: '24px' }}>
                        <button type="button" className="close-modal" onClick={() => setIsReceiptOpen(false)}>&times;</button>

                        {/* Manual Bill & GST Controls (Hidden when printing) */}
                        <div className="no-print invoice-controls-bar">
                            <div className="invoice-ctrl-field" style={{ flex: '1.3', minWidth: '150px' }}>
                                <label>Bill / Invoice Number</label>
                                <input
                                    type="text"
                                    className="search-input"
                                    style={{ width: '100%', minWidth: 0, padding: '7px 10px', fontSize: '13px' }}
                                    value={receiptBillNo}
                                    onChange={e => setReceiptBillNo(e.target.value)}
                                />
                            </div>
                            <div className="invoice-ctrl-field" style={{ width: '115px' }}>
                                <label>Payment Mode</label>
                                <select
                                    className="search-input"
                                    style={{ width: '100%', minWidth: 0, padding: '7px 8px', fontSize: '13px' }}
                                    value={receiptPaymentMode}
                                    onChange={e => setReceiptPaymentMode(e.target.value)}
                                >
                                    {PAYMENT_MODES.map(m => <option key={m} value={m}>{m}</option>)}
                                </select>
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
                                    <div className="invoice-ctrl-field" style={{ width: '74px' }}>
                                        <label>CGST (%)</label>
                                        <input type="number" step="0.5" min="0" className="search-input" style={{ width: '100%', minWidth: 0, padding: '7px 8px', fontSize: '13px' }} value={receiptCgstRate} onChange={e => setReceiptCgstRate(e.target.value)} />
                                    </div>
                                    <div className="invoice-ctrl-field" style={{ width: '74px' }}>
                                        <label>SGST (%)</label>
                                        <input type="number" step="0.5" min="0" className="search-input" style={{ width: '100%', minWidth: 0, padding: '7px 8px', fontSize: '13px' }} value={receiptSgstRate} onChange={e => setReceiptSgstRate(e.target.value)} />
                                    </div>
                                    <div className="invoice-ctrl-field" style={{ flex: '1.1', minWidth: '140px' }}>
                                        <label>GST Mode</label>
                                        <select className="search-input" style={{ width: '100%', minWidth: 0, padding: '7px 8px', fontSize: '13px' }} value={receiptGstMode} onChange={e => setReceiptGstMode(e.target.value)}>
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
                                        <img src="/dashboard/images/logo_icon.png" alt="Physiyoga Logo" style={{ height: '46px', width: 'auto', objectFit: 'contain' }} />
                                        <div>
                                            <div className="invoice-logo" style={{ lineHeight: 1.1 }}>Physi<span>yoga</span></div>
                                            <p style={{ fontSize: '10px', color: 'var(--gray)', marginTop: '2px', fontWeight: 600 }}>
                                                Movement is <span style={{ color: 'var(--primary)' }}>Medicine</span>
                                            </p>
                                        </div>
                                    </div>
                                    <p style={{ fontSize: '11px', color: '#475569', lineHeight: 1.45, marginTop: '4px' }}>
                                        {clinicSettings.clinic_address}<br />
                                        Ph: {clinicSettings.clinic_phone} | {clinicSettings.clinic_email}
                                    </p>
                                </div>
                                <div className="invoice-meta">
                                    <strong style={{ fontSize: '14px', color: 'var(--secondary)', letterSpacing: '0.4px' }}>
                                        {receiptIncludeGst ? 'TAX INVOICE / RECEIPT' : 'INVOICE / RECEIPT'}
                                    </strong><br />
                                    {receiptIncludeGst && (
                                        <>
                                            <span style={{ display: 'inline-block', marginTop: '4px', fontWeight: 700, color: 'var(--secondary)', background: '#fff7ed', border: '1px solid #fed7aa', padding: '2px 7px', borderRadius: '4px', fontSize: '11px' }}>
                                                GSTIN: {clinicSettings.gstin}
                                            </span><br />
                                        </>
                                    )}
                                    <div style={{ marginTop: '6px' }}>
                                        Date: {receiptInvoiceDate ? new Date(receiptInvoiceDate).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN')}<br />
                                        Clinician: {receiptPatient?.assigned_clinician || 'Dr. Swetha R. M. (PT)'}<br />
                                        Mode: {receiptPaymentMode}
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
                                            <tr><td colSpan="5" style={{ textAlign: 'center', color: 'var(--gray)', padding: '15px' }}>No logged sessions found.</td></tr>
                                        ) : receiptSessions.map((r, idx) => (
                                            <tr key={r.id || idx}>
                                                <td>{r.date}</td>
                                                <td style={{ fontWeight: 600 }}>{r.type}</td>
                                                <td style={{ textAlign: 'center' }}>{r.sessions}</td>
                                                <td style={{ fontWeight: 600 }}>₹{formatINR(r.fee)}</td>
                                                <td style={{ fontWeight: 700, color: r.status === 'Paid' ? '#15803d' : '#b45309' }}>{r.status}</td>
                                            </tr>
                                        ))}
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
                                    www.physiyoga.in | {clinicSettings.clinic_email}{receiptIncludeGst ? ` | GSTIN: ${clinicSettings.gstin}` : ''}
                                </p>
                            </div>
                        </div>

                        <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginTop: '20px', flexWrap: 'wrap' }}>
                            <button type="button" className="btn-action btn-action-teal" onClick={handleSaveInvoiceToLedger} disabled={savingInvoice}>
                                {savingInvoice ? 'Saving...' : receiptSavedFlag ? '✅ Update in GST Ledger' : '💾 Save to GST Ledger'}
                            </button>
                            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                                <button type="button" className="btn-action btn-action-outline" onClick={() => setIsReceiptOpen(false)}>Close</button>
                                <button type="button" className="btn-action btn-action-primary" onClick={() => window.print()}>🖨 Print Invoice / Save PDF</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
