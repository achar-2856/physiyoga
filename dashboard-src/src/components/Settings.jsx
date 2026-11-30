import React from 'react';

export default function Settings() {
    const handleSave = () => {
        alert('Clinical configurations successfully saved.');
    };

    return (
        <div>
            <div className="section-header">
                <div className="section-title">
                    <h1>General Settings</h1>
                    <p>Configure administrative values and manage clinic metadata parameters.</p>
                </div>
            </div>

            <div className="admin-card" style={{ maxWidth: '600px' }}>
                <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', marginBottom: '20px', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '10px' }}>
                    Clinic Properties
                </h3>
                <div className="form-group" style={{ marginBottom: '15px' }}>
                    <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)', display: 'block', marginBottom: '6px' }}>Lead Clinician Credentials</label>
                    <input type="text" className="search-input" value="Dr. Swetha R. M. (PT) | Founder & Orthopedic Rehab Specialist" style={{ width: '100%' }} readOnly />
                </div>
                <div className="form-group" style={{ marginBottom: '15px' }}>
                    <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)', display: 'block', marginBottom: '6px' }}>Database Service Provider</label>
                    <input type="text" className="search-input" value="Supabase PostgreSQL Server (Connected)" style={{ width: '100%' }} readOnly />
                </div>
                <div className="form-group" style={{ marginBottom: '25px' }}>
                    <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)', display: 'block', marginBottom: '6px' }}>Admin Access Code</label>
                    <input type="text" className="search-input" value="Coffee@2299" style={{ width: '100%' }} readOnly />
                </div>
                <button className="btn-action btn-action-outline" onClick={handleSave}>Save General Settings</button>
            </div>
        </div>
    );
}
