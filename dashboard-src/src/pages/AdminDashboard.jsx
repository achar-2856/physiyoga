import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AnalyticsDashboard from '../components/AnalyticsDashboard';
import LeadsPipeline from '../components/LeadsPipeline';
import SchedulerAndNotes from '../components/SchedulerAndNotes';
import ClinicalExplorer from '../components/ClinicalExplorer';
import BlogManager from '../components/BlogManager';
import ConsentRegistry from '../components/ConsentRegistry';
import BillingTracker from '../components/BillingTracker';
import Settings from '../components/Settings';
import PatientProfileModal from '../components/PatientProfileModal';
import '../styles/admin.css';

export default function AdminDashboard() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('analytics');
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [selectedPatient360, setSelectedPatient360] = useState(null);
    const [refreshTick, setRefreshTick] = useState(0);

    useEffect(() => {
        if (sessionStorage.getItem('isLoggedIn') !== 'true') {
            navigate('/login');
        }
    }, [navigate]);

    const handleLogout = () => {
        sessionStorage.removeItem('isLoggedIn');
        sessionStorage.removeItem('supabaseSession');
        navigate('/login');
    };

    const handleSelectTab = (tab) => {
        setActiveTab(tab);
        setMobileMenuOpen(false);
    };

    return (
        <div className="admin-shell">
            {/* MOBILE TOP BAR */}
            <header className="mobile-topbar">
                <button
                    type="button"
                    className="mobile-hamburger-btn"
                    aria-label="Toggle navigation menu"
                    onClick={() => setMobileMenuOpen(prev => !prev)}
                >
                    {mobileMenuOpen ? '✕' : '☰'}
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <img src="/dashboard/images/logo_icon.png" alt="Physiyoga Icon" style={{ height: '28px', width: 'auto' }} />
                    <span style={{ color: 'var(--white)', fontFamily: 'var(--font-heading)', fontSize: '16px', fontWeight: 800 }}>Physiyoga CRM</span>
                </div>
                <a href="/dashboard/consent" target="_blank" rel="noopener noreferrer" className="mobile-quick-consent">
                    + Consent
                </a>
            </header>

            {mobileMenuOpen && (
                <div className="sidebar-backdrop" onClick={() => setMobileMenuOpen(false)} />
            )}

            {/* SIDEBAR */}
            <aside className={`sidebar ${mobileMenuOpen ? 'open' : ''}`}>
                <div className="sidebar-brand" style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingLeft: '5px', marginBottom: '36px' }}>
                    <img src="/dashboard/images/logo_icon.png" alt="Physiyoga Icon" style={{ height: '36px', width: 'auto' }} />
                    <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                        <span style={{ color: 'var(--white)', fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 800, textTransform: 'none', letterSpacing: '0.3px', lineHeight: 1.2 }}>Physiyoga</span>
                        <span style={{ color: '#94a3b8', fontFamily: 'var(--font-heading)', fontSize: '9px', fontWeight: 600, textTransform: 'none', letterSpacing: '0.3px', lineHeight: 1.2 }}>
                            Movement is <span style={{ color: 'var(--primary)' }}>Medicine</span>
                        </span>
                    </div>
                </div>

                <ul className="sidebar-menu">
                    <li className={`menu-item ${activeTab === 'analytics' ? 'active' : ''}`} onClick={() => handleSelectTab('analytics')}>
                        <span>📊</span> Command Center
                    </li>
                    <li className={`menu-item ${activeTab === 'leads' ? 'active' : ''}`} onClick={() => handleSelectTab('leads')}>
                        <span>🎯</span> Leads &amp; Inquiries
                    </li>
                    <li className={`menu-item ${activeTab === 'scheduler' ? 'active' : ''}`} onClick={() => handleSelectTab('scheduler')}>
                        <span>📅</span> Scheduler &amp; SOAP
                    </li>
                    <li className={`menu-item ${activeTab === 'billing' ? 'active' : ''}`} onClick={() => handleSelectTab('billing')}>
                        <span>💳</span> Patients &amp; Billing
                    </li>
                    <li className={`menu-item ${activeTab === 'consent' ? 'active' : ''}`} onClick={() => handleSelectTab('consent')}>
                        <span>📝</span> Consent Registry
                    </li>
                    <li className={`menu-item ${activeTab === 'explorer' ? 'active' : ''}`} onClick={() => handleSelectTab('explorer')}>
                        <span>📁</span> Clinical Explorer
                    </li>
                    <li className={`menu-item ${activeTab === 'blogs' ? 'active' : ''}`} onClick={() => handleSelectTab('blogs')}>
                        <span>✍️</span> Blog Manager
                    </li>
                    <li className={`menu-item ${activeTab === 'settings' ? 'active' : ''}`} onClick={() => handleSelectTab('settings')}>
                        <span>⚙</span> Clinic Settings
                    </li>
                </ul>

                <div className="sidebar-footer">
                    <button type="button" className="btn-logout" onClick={handleLogout}>Sign Out</button>
                </div>
            </aside>

            {/* MAIN PORTAL CONTENT */}
            <main className="main-content">
                {activeTab === 'analytics' && (
                    <AnalyticsDashboard
                        key={`analytics-${refreshTick}`}
                        onNavigateTab={handleSelectTab}
                        onOpenPatient={setSelectedPatient360}
                    />
                )}
                {activeTab === 'leads' && (
                    <LeadsPipeline
                        key={`leads-${refreshTick}`}
                        onOpenPatient={setSelectedPatient360}
                    />
                )}
                {activeTab === 'scheduler' && (
                    <SchedulerAndNotes
                        key={`sched-${refreshTick}`}
                        onOpenPatient={setSelectedPatient360}
                    />
                )}
                {activeTab === 'explorer' && <ClinicalExplorer />}
                {activeTab === 'blogs' && <BlogManager />}
                {activeTab === 'consent' && (
                    <ConsentRegistry
                        key={`consent-${refreshTick}`}
                        onOpenPatient={setSelectedPatient360}
                    />
                )}
                {activeTab === 'billing' && (
                    <BillingTracker
                        key={`billing-${refreshTick}`}
                        onOpenPatient={setSelectedPatient360}
                    />
                )}
                {activeTab === 'settings' && <Settings />}
            </main>

            {/* GLOBAL PATIENT 360° PROFILE MODAL */}
            {selectedPatient360 && (
                <PatientProfileModal
                    patientName={selectedPatient360}
                    onClose={() => setSelectedPatient360(null)}
                    onDataUpdated={() => setRefreshTick(t => t + 1)}
                />
            )}
        </div>
    );
}
