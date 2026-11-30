import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../supabase';
import '../styles/login.css';

// SHA-256 Hashing helper
async function sha256(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return hashHex;
}

export default function Login() {
    const navigate = useNavigate();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (sessionStorage.getItem('isLoggedIn') === 'true') {
            navigate('/');
        }
    }, [navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            let loggedIn = false;

            if (supabase) {
                try {
                    const { data, error: authError } = await supabase.auth.signInWithPassword({
                        email: username,
                        password: password
                    });

                    if (!authError && data?.session) {
                        sessionStorage.setItem('isLoggedIn', 'true');
                        sessionStorage.setItem('supabaseSession', JSON.stringify(data.session));
                        loggedIn = true;
                    } else if (authError) {
                        console.warn('Supabase auth failed credentials check, trying fallback...');
                    }
                } catch (netErr) {
                    console.warn('Supabase offline/connection issues, trying local fallback...', netErr);
                }
            }

            if (!loggedIn) {
                // Fallback to local hardcoded credentials (admin / Coffee@2299)
                const userHash = await sha256(username.trim());
                const passHash = await sha256(password);

                if (userHash === '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918' &&
                    passHash === 'e3281e6c3ec62b14909f3e6c38679837f62dc24d65cd1ba9b1e5ea2a192d65cc') {
                    sessionStorage.setItem('isLoggedIn', 'true');
                    loggedIn = true;
                }
            }

            if (loggedIn) {
                navigate('/');
            } else {
                throw new Error('Invalid username or password.');
            }
        } catch (err) {
            setError(err.message || 'An error occurred during verification.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-body-wrapper">
            <div className="bg-shape shape-1"></div>
            <div className="bg-shape shape-2"></div>

            <div className="login-container">
                <div className="login-card">
                    <div className="login-logo" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '2rem' }}>
                        <a href="/" style={{ display: 'flex', alignItems: 'center', gap: '12px', textDecoration: 'none' }}>
                            <img src="/dashboard/images/logo_icon.png" alt="Physiyoga Icon" style={{ height: '48px', width: 'auto' }} />
                            <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                                <span style={{ color: 'var(--white)', fontFamily: 'var(--font-heading)', fontSize: '24px', fontWeight: 800, letterSpacing: '0.5px' }}>Physiyoga</span>
                                <span style={{ color: '#94a3b8', fontFamily: 'var(--font-heading)', fontSize: '11px', fontWeight: 600, letterSpacing: '0.5px' }}>
                                    Movement is <span style={{ color: 'var(--primary)' }}>Medicine</span>
                                </span>
                            </div>
                        </a>
                    </div>

                    {error && (
                        <div className="error-message">
                            <span>⚠️</span>
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div className="form-group">
                            <label htmlFor="username">Email Address</label>
                            <div className="input-wrapper">
                                <input
                                    type="text"
                                    id="username"
                                    className="form-input"
                                    placeholder="dr.swetha@physiyoga.in"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    autoComplete="username"
                                    required
                                />
                            </div>
                        </div>

                        <div className="form-group">
                            <label htmlFor="password">Password</label>
                            <div className="input-wrapper">
                                <input
                                    type="password"
                                    id="password"
                                    className="form-input"
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    autoComplete="current-password"
                                    required
                                />
                            </div>
                        </div>

                        <button type="submit" className="btn-submit" disabled={loading}>
                            {loading && <span className="spinner"></span>}
                            <span>{loading ? 'Verifying...' : 'Sign In'}</span>
                        </button>
                    </form>

                    <div className="back-to-home">
                        <a href="../index.html">← Back to Homepage</a>
                    </div>
                </div>
            </div>
        </div>
    );
}
