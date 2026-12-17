import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AnalyticsDashboard from '../components/AnalyticsDashboard';
import SchedulerAndNotes from '../components/SchedulerAndNotes';
import ClinicalExplorer from '../components/ClinicalExplorer';
import ConsentRegistry from '../components/ConsentRegistry';
import BillingTracker from '../components/BillingTracker';
import Settings from '../components/Settings';
import '../styles/admin.css';

export default function AdminDashboard() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('analytics');
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
                    <span style={{ color: 'var(--white)', fontFamily: 'var(--font-heading)', fontSize: '16px', fontWeight: 800 }}>Physiyoga</span>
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
                <div className="sidebar-brand" style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingLeft: '5px', marginBottom: '40px' }}>
                    <img src="/dashboard/images/logo_icon.png" alt="Physiyoga Icon" style={{ height: '36px', width: 'auto' }} />
                    <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                        <span style={{ color: 'var(--white)', fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: 800, textTransform: 'none', letterSpacing: '0.3px', lineHeight: 1.2 }}>Physiyoga</span>
                        <span style={{ color: '#94a3b8', fontFamily: 'var(--font-heading)', fontSize: '9px', fontWeight: 600, textTransform: 'none', letterSpacing: '0.3px', lineHeight: 1.2 }}>
                            Movement is <span style={{ color: 'var(--primary)' }}>Medicine</span>
                        </span>
                    </div>
                </div>
                
                <ul className="sidebar-menu">
                    <li 
                        className={`menu-item ${activeTab === 'analytics' ? 'active' : ''}`}
                        onClick={() => handleSelectTab('analytics')}
                    >
                        <span>📊</span> Dashboard & Analytics
                    </li>
                    <li 
                        className={`menu-item ${activeTab === 'scheduler' ? 'active' : ''}`}
                        onClick={() => handleSelectTab('scheduler')}
                    >
                        <span>📅</span> Scheduler & Notes
                    </li>
                    <li 
                        className={`menu-item ${activeTab === 'explorer' ? 'active' : ''}`}
                        onClick={() => handleSelectTab('explorer')}
                    >
                        <span>📁</span> Clinical Explorer
                    </li>
                    <li 
                        className={`menu-item ${activeTab === 'consent' ? 'active' : ''}`}
                        onClick={() => handleSelectTab('consent')}
                    >
                        <span>📝</span> Consent Registry
                    </li>
                    <li 
                        className={`menu-item ${activeTab === 'billing' ? 'active' : ''}`}
                        onClick={() => handleSelectTab('billing')}
                    >
                        <span>💳</span> Session & Billing
                    </li>
                    <li 
                        className={`menu-item ${activeTab === 'settings' ? 'active' : ''}`}
                        onClick={() => handleSelectTab('settings')}
                    >
                        <span>⚙</span> System Settings
                    </li>
                </ul>

                <div className="sidebar-footer">
                    <button type="button" className="btn-logout" onClick={handleLogout}>Sign Out</button>
                </div>
            </aside>

            {/* MAIN PORTAL CONTENT */}
            <main className="main-content">
                {activeTab === 'analytics' && <AnalyticsDashboard />}
                {activeTab === 'scheduler' && <SchedulerAndNotes />}
                {activeTab === 'explorer' && <ClinicalExplorer />}
                {activeTab === 'consent' && <ConsentRegistry />}
                {activeTab === 'billing' && <BillingTracker />}
                {activeTab === 'settings' && <Settings />}
            </main>
        </div>
    );
}
