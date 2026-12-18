import React, { useState, useEffect } from 'react';
import { supabase } from '../supabase';

export default function ConsentRegistry({ onOpenPatient }) {
    const [records, setRecords] = useState([]);
    const [filtered, setFiltered] = useState([]);
    const [totalCount, setTotalCount] = useState(0);
    const [todayCount, setTodayCount] = useState(0);

    // Filters
    const [search, setSearch] = useState('');
    const [yearFilter, setYearFilter] = useState('');
    const [monthFilter, setMonthFilter] = useState('');
    const [copiedLink, setCopiedLink] = useState(false);

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const pageSize = 10;

    // Selected record details modal
    const [selectedRecord, setSelectedRecord] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // DB Connection status
    const [connectionError, setConnectionError] = useState(null);
    const [loading, setLoading] = useState(false);

    // Load data from Supabase
    const loadConsentData = async () => {
        setLoading(true);
        setConnectionError(null);
        try {
            if (!supabase) {
                throw new Error("Supabase client is not configured.");
            }

            const { data, error } = await supabase
                .from('patient_consent_records')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;
            setRecords(data || []);
        } catch (err) {
            console.error('Failed to load consents from Supabase:', err);
            setConnectionError(err.message || 'Supabase connection failed.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadConsentData();
    }, []);

    // Apply filters locally
    useEffect(() => {
        let result = [...records];

        // Apply Year/Month Date filter
        if (yearFilter || monthFilter) {
            result = result.filter(r => {
                const dateStr = new Date(r.created_at).toISOString().split('T')[0]; // YYYY-MM-DD
                const matchesYear = yearFilter ? dateStr.startsWith(yearFilter) : true;
                const matchesMonth = monthFilter ? dateStr.substring(5, 7) === monthFilter : true;
                return matchesYear && matchesMonth;
            });
        }

        // Apply text search (name or mobile)
        if (search.trim()) {
            const query = search.toLowerCase().trim();
            result = result.filter(r => 
                (r.patient_name || '').toLowerCase().includes(query) ||
                (r.mobile_number || '').includes(query)
            );
        }

        setFiltered(result);
        setCurrentPage(1); // reset to first page on filter change
    }, [records, search, yearFilter, monthFilter]);

    // Update Stats indicators
    useEffect(() => {
        setTotalCount(filtered.length);
        const todayStr = new Date().toISOString().split('T')[0];
        const countToday = filtered.filter(r => 
            new Date(r.created_at).toISOString().split('T')[0] === todayStr
        ).length;
        setTodayCount(countToday);
    }, [filtered]);

    // Pagination slice
    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, filtered.length);
    const paginatedItems = filtered.slice(startIdx, endIdx);

    const changePage = (direction) => {
        setCurrentPage(prev => prev + direction);
    };

    // Modal operations
    const openDetailsModal = (record) => {
        setSelectedRecord(record);
        setIsModalOpen(true);
    };

    const closeDetailsModal = () => {
        setSelectedRecord(null);
        setIsModalOpen(false);
    };

    // Delete record trigger
    const handleDeleteRecord = async (recordId) => {
        if (!confirm('Are you sure you want to delete this patient consent record? This action is permanent.')) return;

        try {
            if (supabase) {
                const { error } = await supabase
                    .from('patient_consent_records')
                    .delete()
                    .eq('id', recordId);

                if (error) throw error;
                await loadConsentData();
                closeDetailsModal();
            } else {
                throw new Error("No database integration available.");
            }
        } catch (err) {
            console.error('Delete failed:', err);
            alert('Failed to delete: ' + err.message);
        }
    };

    // Export CSV logic (excludes heavy base64 signature images)
    const exportCSV = () => {
        if (filtered.length === 0) {
            alert('No records available to export.');
            return;
        }

        const headers = [
            'ID', 'Date Signed', 'Patient Name', 'Age', 'Gender', 'Mobile', 'Email',
            'Occupation', 'Emergency Contact', 'Emergency Rel', 'Complaint', 
            'Pain Index', 'Allergies', 'Medical History', 'Physio Consent',
            'Refusal Consent', 'Contact Consent', 'Privacy Consent', 'Telehealth Consent'
        ];

        const rows = [headers];

        filtered.forEach(item => {
            rows.push([
                item.id,
                new Date(item.created_at).toISOString().split('T')[0],
                item.patient_name,
                item.age,
                item.gender,
                item.mobile_number,
                item.email || '',
                item.occupation || '',
                item.emergency_contact_name,
                item.emergency_relationship,
                item.primary_complaint.replace(/"/g, '""'),
                item.pain_scale,
                item.allergies,
                (item.medical_history || '').replace(/"/g, '""'),
                item.physio_consent,
                item.refusal_consent,
                item.contact_consent,
                item.privacy_consent,
                item.tele_consent
            ]);
        });

        const csvContent = "data:text/csv;charset=utf-8," 
            + rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
        
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        const y = yearFilter || 'AllYears';
        const m = monthFilter || 'AllMonths';
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `Physiyoga_Consents_${y}_${m}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleCopyConsentLink = () => {
        const consentUrl = `${window.location.origin}/dashboard/consent`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(consentUrl)
                .then(() => {
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2500);
                })
                .catch(() => prompt('Copy this Consent Form link:', consentUrl));
        } else {
            prompt('Copy this Consent Form link:', consentUrl);
        }
    };

    const handleOpenInCRM = async (record) => {
        if (!record?.patient_name) return;
        try {
            if (supabase) {
                const { data: existing } = await supabase
                    .from('billing_patients')
                    .select('id')
                    .eq('patient_name', record.patient_name)
                    .maybeSingle();

                if (!existing) {
                    await supabase.from('billing_patients').insert([{
                        patient_name: record.patient_name,
                        phone_number: record.mobile_number || null,
                        email: record.email || null,
                        diagnosis: record.primary_complaint || null,
                        start_date: new Date(record.created_at || Date.now()).toISOString().split('T')[0],
                        planned_sessions: 10,
                        status: 'Active',
                        referral_source: 'Digital Consent Intake'
                    }]);
                }
            }
        } catch (err) {
            console.warn('Could not sync consent patient to CRM:', err);
        }
        closeDetailsModal();
        if (onOpenPatient) {
            onOpenPatient(record.patient_name);
        }
    };

    return (
        <div>
            <div className="section-header">
                <div className="section-title">
                    <h1>Patient Consent Registry</h1>
                    <p>Manage, view, and export medical rehabilitation consent records.</p>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <button type="button" className="btn-action btn-action-outline" onClick={handleCopyConsentLink}>
                        <span>{copiedLink ? '✅' : '🔗'}</span> {copiedLink ? 'Link Copied!' : 'Copy Consent Link'}
                    </button>
                    <a href="/dashboard/consent" target="_blank" rel="noopener noreferrer" className="btn-action btn-action-primary">
                        <span>+</span> New Patient Consent
                    </a>
                </div>
            </div>

            {/* Statistics */}
            <div className="stats-grid">
                <div className="stat-card">
                    <div className="stat-label">Total Consent Submissions</div>
                    <div className="stat-value">{totalCount}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Recent Submissions (Today)</div>
                    <div className="stat-value teal">{todayCount}</div>
                </div>
                <div className="stat-card">
                    <div className="stat-label">Consent Agreement Rate</div>
                    <div className="stat-value gold">100%</div>
                </div>
            </div>

            {/* Search and Action Bar */}
            <div className="admin-card" style={{ paddingBottom: '10px' }}>
                <div className="filter-bar">
                    <select 
                        className="search-input" 
                        style={{ padding: '10px', width: '105px', minWidth: 'auto' }}
                        value={yearFilter}
                        onChange={e => setYearFilter(e.target.value)}
                    >
                        <option value="">All Years</option>
                        <option value="2026">2026</option>
                        <option value="2025">2025</option>
                        <option value="2024">2024</option>
                    </select>
                    <select 
                        className="search-input" 
                        style={{ padding: '10px', width: '125px', minWidth: 'auto' }}
                        value={monthFilter}
                        onChange={e => setMonthFilter(e.target.value)}
                    >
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
                        placeholder="Search by Patient Name or Mobile..." 
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                    />
                    <button className="btn-action btn-action-outline" onClick={exportCSV}>
                        <span>📥</span> Export CSV
                    </button>
                    <button className="btn-action btn-action-outline" onClick={loadConsentData} style={{ marginLeft: 'auto' }}>
                        <span>🔄</span> Refresh
                    </button>
                </div>

                <div className="table-responsive">
                    <table className="admin-table">
                        <thead>
                            <tr>
                                <th>Date Signed</th>
                                <th>Patient Name</th>
                                <th>Age/Gender</th>
                                <th>Mobile Number</th>
                                <th>Pain Level</th>
                                <th>Physio Consent</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="7" style={{ textAlign: 'center', color: 'var(--gray)', padding: '30px' }}>
                                        Loading consent records from database...
                                    </td>
                                </tr>
                            ) : connectionError ? (
                                <tr>
                                    <td colSpan="7" style={{ textAlign: 'center', color: '#ef4444', padding: '30px', fontWeight: '600' }}>
                                        Database Connection Failed: {connectionError}
                                    </td>
                                </tr>
                            ) : paginatedItems.length === 0 ? (
                                <tr>
                                    <td colSpan="7" style={{ textAlign: 'center', color: 'var(--gray)', padding: '30px' }}>
                                        No patient consent logs matched the filters.
                                    </td>
                                </tr>
                            ) : (
                                paginatedItems.map((item) => {
                                    const dateStr = new Date(item.created_at).toLocaleDateString('en-IN', {
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric'
                                    });
                                    const hasConsented = item.physio_consent?.includes('consent given');
                                    const consentStatusLabel = hasConsented ? 
                                        <span style={{ color: '#0f766e', background: '#f0fdfa', padding: '4px 8px', borderRadius: '4px', fontWeight: 600, fontSize: '11px' }}>Consented</span> :
                                        <span style={{ color: '#b91c1c', background: '#fef2f2', padding: '4px 8px', borderRadius: '4px', fontWeight: 600, fontSize: '11px' }}>Refused</span>;

                                    const handleOpenInCRM = async (record) => {
        if (!record?.patient_name) return;
        try {
            if (supabase) {
                const { data: existing } = await supabase
                    .from('billing_patients')
                    .select('id')
                    .eq('patient_name', record.patient_name)
                    .maybeSingle();

                if (!existing) {
                    await supabase.from('billing_patients').insert([{
                        patient_name: record.patient_name,
                        phone_number: record.mobile_number || null,
                        email: record.email || null,
                        diagnosis: record.primary_complaint || null,
                        start_date: new Date(record.created_at || Date.now()).toISOString().split('T')[0],
                        planned_sessions: 10,
                        status: 'Active',
                        referral_source: 'Digital Consent Intake'
                    }]);
                }
            }
        } catch (err) {
            console.warn('Could not sync consent patient to CRM:', err);
        }
        closeDetailsModal();
        if (onOpenPatient) {
            onOpenPatient(record.patient_name);
        }
    };

    return (
                                        <tr key={item.id}>
                                            <td style={{ fontWeight: 600 }}>{dateStr}</td>
                                            <td style={{ fontWeight: 700, color: 'var(--secondary)' }}>{item.patient_name}</td>
                                            <td>{item.age} / {item.gender}</td>
                                            <td>{item.mobile_number}</td>
                                            <td style={{ textAlign: 'center' }}>
                                                <span style={{ fontWeight: 700, color: item.pain_scale >= 7 ? '#ef4444' : item.pain_scale >= 4 ? '#f59e0b' : '#10b981' }}>
                                                    {item.pain_scale}/10
                                                </span>
                                            </td>
                                            <td>{consentStatusLabel}</td>
                                            <td style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                                <button type="button" className="btn-action btn-action-teal" style={{ padding: '6px 10px', fontSize: '12px' }} onClick={() => openDetailsModal(item)}>Details</button>
                                                {onOpenPatient && (
                                                    <button type="button" className="btn-action btn-action-outline" style={{ padding: '6px 10px', fontSize: '12px' }} onClick={() => handleOpenInCRM(item)}>👤 360°</button>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                <div className="pagination-container">
                    <div className="pagination-info">
                        Showing {filtered.length === 0 ? 0 : startIdx + 1} to {endIdx} of {filtered.length} records
                    </div>
                    <div className="pagination-controls">
                        <button 
                            className="btn-action btn-action-outline" 
                            disabled={currentPage === 1 || loading}
                            onClick={() => changePage(-1)}
                        >
                            Previous
                        </button>
                        <button 
                            className="btn-action btn-action-outline" 
                            disabled={endIdx >= filtered.length || loading}
                            onClick={() => changePage(1)}
                        >
                            Next
                        </button>
                    </div>
                </div>
            </div>

            {/* Details Modal */}
            {isModalOpen && selectedRecord && (
                <div className="modal active">
                    <div className="modal-content">
                        <button className="close-modal" onClick={closeDetailsModal}>&times;</button>
                        <h3 className="modal-title">Complete Patient Consent File</h3>
                        
                        <div className="consent-detail-grid">
                            <div className="detail-item">
                                <label>Patient Name</label>
                                <span>{selectedRecord.patient_name}</span>
                            </div>
                            <div className="detail-item">
                                <label>Age / Gender</label>
                                <span>{selectedRecord.age} / {selectedRecord.gender}</span>
                            </div>
                            <div className="detail-item">
                                <label>Occupation</label>
                                <span>{selectedRecord.occupation || 'N/A'}</span>
                            </div>
                            <div className="detail-item">
                                <label>Mobile Number</label>
                                <span>{selectedRecord.mobile_number}</span>
                            </div>
                            <div className="detail-item">
                                <label>Email Address</label>
                                <span>{selectedRecord.email || 'N/A'}</span>
                            </div>
                            <div className="detail-item">
                                <label>Emergency Contact</label>
                                <span>{selectedRecord.emergency_contact_name} ({selectedRecord.emergency_relationship})</span>
                            </div>
                            <div className="detail-item">
                                <label>Emergency Phone</label>
                                <span>{selectedRecord.emergency_contact_number || 'N/A'}</span>
                            </div>
                            <div className="detail-item full-width">
                                <label>Primary Complaint</label>
                                <span>{selectedRecord.primary_complaint}</span>
                            </div>
                            <div className="detail-item">
                                <label>Pain Scale Index</label>
                                <span style={{ fontWeight: 700, color: '#ef4444' }}>{selectedRecord.pain_scale}/10</span>
                            </div>
                            <div className="detail-item">
                                <label>Allergies Status</label>
                                <span>{selectedRecord.allergies}</span>
                            </div>
                            <div className="detail-item full-width">
                                <label>Relevant Medical History</label>
                                <span>{selectedRecord.medical_history || 'None reported'}</span>
                            </div>
                            <div className="detail-item full-width">
                                <label>Diagnosed Conditions History</label>
                                <span>
                                    {Array.isArray(selectedRecord.health_history) 
                                        ? selectedRecord.health_history.join(', ') 
                                        : selectedRecord.health_history || 'None'}
                                </span>
                            </div>
                            <div className="detail-item full-width" style={{ borderTop: '1px dashed var(--gray-light)', paddingTop: '10px', marginTop: '5px' }}>
                                <label>Physiotherapy Consent Selection</label>
                                <span style={{ fontWeight: 600 }}>{selectedRecord.physio_consent}</span>
                            </div>
                            <div className="detail-item">
                                <label>Refusal & Withdraw Consent</label>
                                <span>{selectedRecord.refusal_consent}</span>
                            </div>
                            <div className="detail-item">
                                <label>Manual Contact Consent</label>
                                <span>{selectedRecord.contact_consent}</span>
                            </div>
                            <div className="detail-item">
                                <label>Privacy Policy Agreement</label>
                                <span>{selectedRecord.privacy_consent}</span>
                            </div>
                            <div className="detail-item">
                                <label>Telehealth virtual Consultation</label>
                                <span>{selectedRecord.tele_consent}</span>
                            </div>
                            <div className="detail-item">
                                <label>Dry Needling Consent</label>
                                <span>{selectedRecord.needling_consent || 'N/A'}</span>
                            </div>
                            <div className="detail-item">
                                <label>Photo & Video Consent</label>
                                <span>{selectedRecord.media_consent || 'N/A'}</span>
                            </div>
                            <div className="detail-item full-width">
                                <label>Patient Digital Signature</label>
                                <div className="signature-display-box">
                                    {selectedRecord.signature_image ? (
                                        <img src={selectedRecord.signature_image} className="signature-img" alt="Patient drawn signature" />
                                    ) : (
                                        <span style={{ color: 'var(--gray)' }}>No signature file recorded</span>
                                    )}
                                </div>
                            </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '30px', borderTop: '1.5px solid var(--gray-light)', paddingTop: '15px', gap: '10px', flexWrap: 'wrap' }}>
                            {onOpenPatient && (
                                <button type="button" className="btn-action btn-action-teal" onClick={() => handleOpenInCRM(selectedRecord)}>
                                    👤 Open in Patient 360°
                                </button>
                            )}
                            <button type="button" className="btn-action" style={{ color: '#ef4444', background: 'rgba(239, 68, 68, 0.1)' }} onClick={() => handleDeleteRecord(selectedRecord.id)}>
                                Permanent Delete
                            </button>
                            <button type="button" className="btn-action btn-action-outline" onClick={closeDetailsModal}>
                                Close Record
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
