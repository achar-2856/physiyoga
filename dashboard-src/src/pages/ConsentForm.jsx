import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabase';
import '../styles/consent.css';

const HEALTH_CONDITIONS = [
    'High Blood Pressure', 'Heart Disease / Attack', 'Diabetes (Type I or II)',
    'Asthma / Lung Conditions', 'Epilepsy / Seizures', 'Stroke / Neurological Issues',
    'Cancer / Tumor', 'Kidney / Liver Disease', 'Arthritis / Joint Wear',
    'Osteoporosis / Low Density', 'Recent Fractures (12 months)', 'Metal Implants / Pacemaker',
    'Bleeding / Blood Disorders', 'Chronic Pain Syndrome', 'Anxiety / Depression',
    'NONE'
];

const PHOTO_OPTIONS = [
    'Clinical documentation only',
    'Progress tracking',
    'Educational purposes',
    'Social media/marketing',
    'NONE'
];

export default function ConsentForm() {
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const formTopRef = useRef(null);

    // Form inputs state
    const [name, setName] = useState('');
    const [age, setAge] = useState('');
    const [gender, setGender] = useState('');
    const [occupation, setOccupation] = useState('');
    const [mobile, setMobile] = useState('');
    const [email, setEmail] = useState('');
    
    const [emergencyName, setEmergencyName] = useState('');
    const [emergencyPhone, setEmergencyPhone] = useState('');
    const [emergencyRelation, setEmergencyRelation] = useState('');
    const [complaint, setComplaint] = useState('');
    const [painScale, setPainScale] = useState(null);

    const [medicalHistory, setMedicalHistory] = useState('');
    const [allergies, setAllergies] = useState('');
    const [pregnant, setPregnant] = useState('N/A');
    const [healthHistory, setHealthHistory] = useState([]);

    const [physioConsent, setPhysioConsent] = useState('');
    const [refusalConsent, setRefusalConsent] = useState('');
    const [contactConsent, setContactConsent] = useState('');
    const [privacyConsent, setPrivacyConsent] = useState('');
    const [teleConsent, setTeleConsent] = useState('');
    const [needlingConsent, setNeedlingConsent] = useState('N/A');
    const [photoConsent, setPhotoConsent] = useState([]);

    const [declarationAgree, setDeclarationAgree] = useState('');

    // Canvas signature state
    const canvasRef = useRef(null);
    const hasSignedRef = useRef(false);
    const [isDrawing, setIsDrawing] = useState(false);
    const [hasSigned, setHasSigned] = useState(false);

    // Initial canvas setup when step is 5 (deferred to next frame so layout dimensions are ready)
    useEffect(() => {
        if (step !== 5) return;
        const rafId = requestAnimationFrame(() => {
            setupCanvas();
        });
        const handleResize = () => {
            if (!hasSignedRef.current) setupCanvas();
        };
        window.addEventListener('resize', handleResize);
        return () => {
            cancelAnimationFrame(rafId);
            window.removeEventListener('resize', handleResize);
        };
    }, [step]);

    const setupCanvas = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const cssWidth = rect.width || canvas.offsetWidth || 600;
        const cssHeight = rect.height || canvas.offsetHeight || 180;
        const ratio = Math.max(window.devicePixelRatio || 1, 1);
        canvas.width = Math.round(cssWidth * ratio);
        canvas.height = Math.round(cssHeight * ratio);
        const ctx = canvas.getContext('2d');
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#0F172A';
        hasSignedRef.current = false;
        setHasSigned(false);
    };

    // Unified Pointer drawing handlers (works across laptop mouse/trackpad, tablet stylus, and phone touch)
    const getPos = (e) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    };

    const handlePointerDown = (e) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        if (canvas.setPointerCapture && e.pointerId !== undefined) {
            try { canvas.setPointerCapture(e.pointerId); } catch {}
        }
        const pos = getPos(e);
        const ctx = canvas.getContext('2d');
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
        ctx.lineTo(pos.x + 0.1, pos.y + 0.1);
        ctx.stroke();
        setIsDrawing(true);
        hasSignedRef.current = true;
        setHasSigned(true);
        setErrorMsg('');
    };

    const handlePointerMove = (e) => {
        if (!isDrawing) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const pos = getPos(e);
        const ctx = canvas.getContext('2d');
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
        hasSignedRef.current = true;
        setHasSigned(true);
    };

    const handlePointerUp = (e) => {
        if (!isDrawing) return;
        const canvas = canvasRef.current;
        if (canvas && canvas.releasePointerCapture && e.pointerId !== undefined) {
            try { canvas.releasePointerCapture(e.pointerId); } catch {}
        }
        setIsDrawing(false);
    };

    const clearSignature = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        hasSignedRef.current = false;
        setHasSigned(false);
    };

    // Health History change handler
    const handleHealthHistoryChange = (cond) => {
        if (cond === 'NONE') {
            setHealthHistory(['NONE']);
        } else {
            setHealthHistory(prev => {
                const filtered = prev.filter(c => c !== 'NONE');
                if (filtered.includes(cond)) {
                    return filtered.filter(c => c !== cond);
                } else {
                    return [...filtered, cond];
                }
            });
        }
    };

    // Photo consent change handler
    const handlePhotoConsentChange = (opt) => {
        if (opt === 'NONE') {
            setPhotoConsent(['NONE']);
        } else {
            setPhotoConsent(prev => {
                const filtered = prev.filter(o => o !== 'NONE');
                if (filtered.includes(opt)) {
                    return filtered.filter(o => o !== opt);
                } else {
                    return [...filtered, opt];
                }
            });
        }
    };

    const scrollToFormTop = () => {
        if (formTopRef.current) {
            formTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    // Step navigations and validations
    const validateStep = (currentStep) => {
        if (currentStep === 1) {
            if (!name.trim() || !age || !gender || !occupation.trim() || !mobile.trim()) {
                setErrorMsg('Please fill out all required personal details (Name, Age, Gender, Occupation, and Mobile Number).');
                scrollToFormTop();
                return false;
            }
            if (!/^\d{10}$/.test(mobile.replace(/[- ]/g, ''))) {
                setErrorMsg('Please enter a valid 10-digit mobile number.');
                scrollToFormTop();
                return false;
            }
        } else if (currentStep === 2) {
            if (!emergencyName.trim() || !emergencyRelation.trim() || !complaint.trim() || painScale === null) {
                setErrorMsg('Please complete all required symptoms, pain level (0–10), and emergency contact details.');
                scrollToFormTop();
                return false;
            }
        } else if (currentStep === 3) {
            if (!medicalHistory.trim() || !allergies || healthHistory.length === 0) {
                setErrorMsg('Please select at least one option under Diagnosed Medical Conditions (or NONE) and fill Surgical History & Allergy Check.');
                scrollToFormTop();
                return false;
            }
        } else if (currentStep === 4) {
            if (!physioConsent || !refusalConsent || !contactConsent || !privacyConsent || !teleConsent || photoConsent.length === 0) {
                setErrorMsg('Please respond to all required clinical consent statements before continuing.');
                scrollToFormTop();
                return false;
            }
        }
        setErrorMsg('');
        return true;
    };

    const nextStep = () => {
        if (validateStep(step)) {
            setStep(prev => prev + 1);
            scrollToFormTop();
        }
    };

    const prevStep = () => {
        setErrorMsg('');
        setStep(prev => prev - 1);
        scrollToFormTop();
    };

    // Form Submit logic
    const handleSubmit = async () => {
        if (!declarationAgree) {
            setErrorMsg('Please read and select "I agree to this declaration" to proceed.');
            scrollToFormTop();
            return;
        }
        if (!hasSigned || !canvasRef.current) {
            setErrorMsg('Please draw your signature inside the signature box to complete your consent.');
            scrollToFormTop();
            return;
        }
        setErrorMsg('');

        setLoading(true);

        const signatureImage = canvasRef.current.toDataURL('image/png');

        const payload = {
            patient_name: name.trim(),
            age: age,
            gender: gender,
            occupation: occupation.trim(),
            mobile_number: mobile.replace(/[- ]/g, ''),
            email: email.trim() || null,
            emergency_contact_name: emergencyName.trim(),
            emergency_contact_number: emergencyPhone.trim() || null,
            emergency_relationship: emergencyRelation.trim(),
            primary_complaint: complaint.trim(),
            pain_scale: parseInt(painScale),
            medical_history: medicalHistory.trim(),
            allergies: allergies,
            pregnant: gender === 'Female' ? pregnant : 'N/A',
            health_history: healthHistory,
            physio_consent: physioConsent,
            refusal_consent: refusalConsent,
            contact_consent: contactConsent,
            media_consent: photoConsent.join(', '),
            privacy_consent: privacyConsent,
            tele_consent: teleConsent,
            needling_consent: needlingConsent,
            declaration_agree: declarationAgree,
            signature_image: signatureImage
        };

        try {
            if (!supabase) {
                throw new Error('Supabase database client is not configured.');
            }

            const { error } = await supabase
                .from('patient_consent_records')
                .insert([payload]);

            if (error) throw error;
            setSuccess(true);
        } catch (err) {
            console.error('Submission failed:', err);
            setErrorMsg('Submission failed: ' + (err.message || 'Unknown network error. Please try again.'));
            scrollToFormTop();
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setName('');
        setAge('');
        setGender('');
        setOccupation('');
        setMobile('');
        setEmail('');
        setEmergencyName('');
        setEmergencyPhone('');
        setEmergencyRelation('');
        setComplaint('');
        setPainScale(null);
        setMedicalHistory('');
        setAllergies('');
        setPregnant('N/A');
        setHealthHistory([]);
        setPhysioConsent('');
        setRefusalConsent('');
        setContactConsent('');
        setPrivacyConsent('');
        setTeleConsent('');
        setNeedlingConsent('N/A');
        setPhotoConsent([]);
        setDeclarationAgree('');
        setHasSigned(false);
        setSuccess(false);
        setStep(1);
    };

    return (
        <div className="consent-body-wrapper">
            <div className="form-container" ref={formTopRef}>
                {/* Header */}
                <div className="form-header">
                    <h1>Physi<span>yoga</span></h1>
                    <p>Patient Consent & Medical Intake Form</p>
                </div>

                {/* Progress */}
                <div className="progress-bar-container">
                    {[1, 2, 3, 4, 5].map(num => (
                        <div key={num} className={`progress-step ${step >= num ? 'active' : ''}`}>
                            <div className="progress-step-num">{num}</div>
                            <span className="step-label">
                                {num === 1 && 'Patient info'}
                                {num === 2 && 'Symptoms'}
                                {num === 3 && 'Medical History'}
                                {num === 4 && 'Consents'}
                                {num === 5 && 'Sign'}
                            </span>
                        </div>
                    ))}
                </div>

                {errorMsg && (
                    <div className="form-error-banner" role="alert" style={{ marginTop: '20px' }}>
                        ⚠️ {errorMsg}
                    </div>
                )}

                {/* Form Steps */}
                <div className="form-content-wrapper">
                    {/* Step 1: Personal Info */}
                    <div className={`form-step-content ${step === 1 ? 'active' : ''}`}>
                        <h3 className="step-title">Patient Personal Information</h3>
                        <div className="form-group">
                            <label>Full Name *</label>
                            <input type="text" className="form-input" placeholder="Enter full name" value={name} onChange={e => setName(e.target.value)} required />
                        </div>
                        <div className="form-row-2col">
                            <div className="form-group">
                                <label>Age *</label>
                                <input type="number" className="form-input" placeholder="Age" min="1" max="120" value={age} onChange={e => setAge(e.target.value)} required />
                            </div>
                            <div className="form-group">
                                <label>Gender *</label>
                                <select className="form-select" value={gender} onChange={e => { setGender(e.target.value); if (e.target.value !== 'Female') setPregnant('N/A'); }} required>
                                    <option value="">Select Gender</option>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                    <option value="Other">Other</option>
                                </select>
                            </div>
                        </div>
                        <div className="form-group">
                            <label>Occupation *</label>
                            <input type="text" className="form-input" placeholder="e.g. Software Engineer" value={occupation} onChange={e => setOccupation(e.target.value)} required />
                        </div>
                        <div className="form-row-2col">
                            <div className="form-group">
                                <label>Mobile Number *</label>
                                <input type="tel" className="form-input" placeholder="10-digit phone" value={mobile} onChange={e => setMobile(e.target.value)} required />
                            </div>
                            <div className="form-group">
                                <label>Email Address</label>
                                <input type="email" className="form-input" placeholder="email@address.com" value={email} onChange={e => setEmail(e.target.value)} />
                            </div>
                        </div>
                    </div>

                    {/* Step 2: Emergency & Symptoms */}
                    <div className={`form-step-content ${step === 2 ? 'active' : ''}`}>
                        <h3 className="step-title">Symptom Diagnostic & Emergency Contact</h3>
                        <div className="form-row-2col">
                            <div className="form-group">
                                <label>Emergency Contact Name *</label>
                                <input type="text" className="form-input" placeholder="Contact Name" value={emergencyName} onChange={e => setEmergencyName(e.target.value)} required />
                            </div>
                            <div className="form-group">
                                <label>Relationship *</label>
                                <input type="text" className="form-input" placeholder="e.g. Spouse / Parent" value={emergencyRelation} onChange={e => setEmergencyRelation(e.target.value)} required />
                            </div>
                        </div>
                        <div className="form-group">
                            <label>Emergency Contact Phone</label>
                            <input type="tel" className="form-input" placeholder="Phone Number" value={emergencyPhone} onChange={e => setEmergencyPhone(e.target.value)} />
                        </div>
                        <div className="form-group">
                            <label>Primary Physical Complaint *</label>
                            <textarea className="form-textarea" rows="3" placeholder="Describe symptoms, locations, and onset of your condition" value={complaint} onChange={e => setComplaint(e.target.value)} required></textarea>
                        </div>
                        <div className="form-group">
                            <label>Rate Pain Level (0 = No Pain, 10 = Severe Pain) *</label>
                            <div className="pain-scale-container">
                                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(val => (
                                    <button
                                        key={val}
                                        type="button"
                                        className={`pain-btn ${painScale === val ? 'selected' : ''}`}
                                        onClick={() => setPainScale(val)}
                                    >
                                        {val}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Step 3: Medical History */}
                    <div className={`form-step-content ${step === 3 ? 'active' : ''}`}>
                        <h3 className="step-title">Relevant Medical & Health History</h3>
                        <div className="form-group">
                            <label>Diagnosed Medical Conditions *</label>
                            <div className="checkbox-grid">
                                {HEALTH_CONDITIONS.map(cond => (
                                    <label key={cond} className="checkbox-item">
                                        <input
                                            type="checkbox"
                                            value={cond}
                                            checked={healthHistory.includes(cond)}
                                            onChange={() => handleHealthHistoryChange(cond)}
                                        />
                                        <span className="checkbox-label">{cond}</span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        {gender === 'Female' && (
                            <div className="form-group">
                                <label>Are you currently pregnant?</label>
                                <select className="form-select" value={pregnant} onChange={e => setPregnant(e.target.value)}>
                                    <option value="N/A">Not Applicable</option>
                                    <option value="Yes">Yes</option>
                                    <option value="No">No</option>
                                </select>
                            </div>
                        )}

                        <div className="form-group">
                            <label>Surgical History / Relevant Fractures *</label>
                            <input type="text" className="form-input" placeholder="Detail any major surgeries or injuries, or write None" value={medicalHistory} onChange={e => setMedicalHistory(e.target.value)} required />
                        </div>
                        <div className="form-group">
                            <label>Allergy Check *</label>
                            <input type="text" className="form-input" placeholder="State any material or skin allergies, or write None" value={allergies} onChange={e => setAllergies(e.target.value)} required />
                        </div>
                    </div>

                    {/* Step 4: Consents */}
                    <div className={`form-step-content ${step === 4 ? 'active' : ''}`}>
                        <h3 className="step-title">Consent Statement Sign-Offs</h3>
                        
                        {/* Physio Consent */}
                        <div className="form-group">
                            <label>1. Consent to Physiotherapy Assessment & Treatment *</label>
                            <p style={{ fontSize: '11px', color: 'var(--gray)', marginBottom: '8px' }}>
                                I authorize clinical assessments, diagnostic tests, manual therapy, and rehabilitation movements recommended by Swetha R.M (PT).
                            </p>
                            <div className="radio-options-group">
                                <label className={`radio-option-item ${physioConsent === 'consent given' ? 'selected' : ''}`}>
                                    <input type="radio" name="physio_consent" value="consent given" checked={physioConsent === 'consent given'} onChange={() => setPhysioConsent('consent given')} />
                                    <span>Yes, I consent to treatment</span>
                                </label>
                                <label className={`radio-option-item ${physioConsent === 'consent refused' ? 'selected' : ''}`}>
                                    <input type="radio" name="physio_consent" value="consent refused" checked={physioConsent === 'consent refused'} onChange={() => setPhysioConsent('consent refused')} />
                                    <span>No, I refuse treatment</span>
                                </label>
                            </div>
                        </div>

                        {/* Refusal Consent */}
                        <div className="form-group">
                            <label>2. Right to Refusal and Withdraw *</label>
                            <p style={{ fontSize: '11px', color: 'var(--gray)', marginBottom: '8px' }}>
                                I understand I retain the right to halt or refuse specific diagnostic tests, needle treatments, or spinal manipulations at any time.
                            </p>
                            <div className="radio-options-group">
                                <label className={`radio-option-item ${refusalConsent === 'understood' ? 'selected' : ''}`}>
                                    <input type="radio" name="refusal" value="understood" checked={refusalConsent === 'understood'} onChange={() => setRefusalConsent('understood')} />
                                    <span>I understand my right to withdraw</span>
                                </label>
                            </div>
                        </div>

                        {/* Dry Needling Consent */}
                        <div className="form-group">
                            <label>3. Dry Needling Therapy (Optional)</label>
                            <p style={{ fontSize: '11px', color: 'var(--gray)', marginBottom: '8px' }}>
                                I consent to dry needling treatment to release muscular trigger points using sterile acupuncture needles when indicated.
                            </p>
                            <div className="radio-options-group">
                                <label className={`radio-option-item ${needlingConsent === 'needling consented' ? 'selected' : ''}`}>
                                    <input type="radio" name="needling" value="needling consented" checked={needlingConsent === 'needling consented'} onChange={() => setNeedlingConsent('needling consented')} />
                                    <span>I consent to dry needling</span>
                                </label>
                                <label className={`radio-option-item ${needlingConsent === 'needling refused' ? 'selected' : ''}`}>
                                    <input type="radio" name="needling" value="needling refused" checked={needlingConsent === 'needling refused'} onChange={() => setNeedlingConsent('needling refused')} />
                                    <span>I refuse dry needling treatment</span>
                                </label>
                            </div>
                        </div>

                        {/* Photos & Videos Consent */}
                        <div className="form-group">
                            <label>4. Photo and Video Release *</label>
                            <div className="checkbox-grid">
                                {PHOTO_OPTIONS.map(opt => (
                                    <label key={opt} className="checkbox-item">
                                        <input
                                            type="checkbox"
                                            value={opt}
                                            checked={photoConsent.includes(opt)}
                                            onChange={() => handlePhotoConsentChange(opt)}
                                        />
                                        <span className="checkbox-label">{opt}</span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        {/* Contact Consent */}
                        <div className="form-group">
                            <label>5. Contact Communication Consent *</label>
                            <div className="radio-options-group">
                                <label className={`radio-option-item ${contactConsent === 'contact consented' ? 'selected' : ''}`}>
                                    <input type="radio" name="contact" value="contact consented" checked={contactConsent === 'contact consented'} onChange={() => setContactConsent('contact consented')} />
                                    <span>I agree to receive communications (calls, email, WhatsApp)</span>
                                </label>
                            </div>
                        </div>

                        {/* Privacy Consent */}
                        <div className="form-group">
                            <label>6. Privacy and Data Security Consent *</label>
                            <div className="radio-options-group">
                                <label className={`radio-option-item ${privacyConsent === 'privacy consented' ? 'selected' : ''}`}>
                                    <input type="radio" name="privacy" value="privacy consented" checked={privacyConsent === 'privacy consented'} onChange={() => setPrivacyConsent('privacy consented')} />
                                    <span>I agree to standard medical privacy procedures</span>
                                </label>
                            </div>
                        </div>

                        {/* Telehealth Consent */}
                        <div className="form-group">
                            <label>7. Telehealth Virtual Consultation Consent *</label>
                            <div className="radio-options-group">
                                <label className={`radio-option-item ${teleConsent === 'tele consented' ? 'selected' : ''}`}>
                                    <input type="radio" name="tele" value="tele consented" checked={teleConsent === 'tele consented'} onChange={() => setTeleConsent('tele consented')} />
                                    <span>I consent to remote diagnostics if required</span>
                                </label>
                            </div>
                        </div>
                    </div>

                    {/* Step 5: Signature */}
                    <div className={`form-step-content ${step === 5 ? 'active' : ''}`}>
                        <h3 className="step-title">Patient Declarations & Signature</h3>
                        
                        <div className="form-group">
                            <label>Declaration Statement *</label>
                            <div className="consent-statement-box">
                                I declare that the details and history reported above are accurate to the best of my knowledge. I understand the procedures, benefits, and risks related to physical therapy and select treatments.
                            </div>
                            <div className="radio-options-group">
                                <label className={`radio-option-item ${declarationAgree === 'agree' ? 'selected' : ''}`}>
                                    <input type="radio" name="declaration" value="agree" checked={declarationAgree === 'agree'} onChange={() => setDeclarationAgree('agree')} />
                                    <span>I agree to this declaration</span>
                                </label>
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Patient Digital Signature *</label>
                            <div className="signature-wrapper">
                                <canvas
                                    ref={canvasRef}
                                    className="signature-canvas"
                                    onPointerDown={handlePointerDown}
                                    onPointerMove={handlePointerMove}
                                    onPointerUp={handlePointerUp}
                                    onPointerLeave={handlePointerUp}
                                    onPointerCancel={handlePointerUp}
                                />
                            </div>
                            <div className="signature-actions">
                                <button type="button" className="clear-btn" onClick={clearSignature}>Clear Signature Pad</button>
                                <span style={{ fontSize: '11px', color: 'var(--gray)' }}>Draw signature inside the box using pointer/finger</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Actions footer */}
                <div className="form-actions">
                    {step > 1 && (
                        <button type="button" className="btn-nav btn-prev" onClick={prevStep}>Previous</button>
                    )}
                    {step < 5 ? (
                        <button type="button" className="btn-nav btn-next" onClick={nextStep}>Next</button>
                    ) : (
                        <button type="button" className="btn-nav btn-submit" onClick={handleSubmit} disabled={loading}>
                            {loading ? 'Submitting...' : 'Submit Consent Form'}
                        </button>
                    )}
                </div>

                {/* Loading overlay */}
                <div className={`overlay-screen ${loading && !success ? 'active' : ''}`}>
                    <div className="consent-spinner"></div>
                    <h3 className="success-title">Uploading Records</h3>
                    <p className="success-desc">Submitting medical intake answers to the clinic registry...</p>
                </div>

                {/* Success overlay */}
                <div className={`overlay-screen ${success ? 'active' : ''}`}>
                    <div className="success-icon">✓</div>
                    <h3 className="success-title">Consent Logged Successfully</h3>
                    <p className="success-desc">Your clinical details and electronic signatures have been securely logged inside the database.</p>
                    <button type="button" className="btn-nav btn-next" onClick={resetForm}>Register Next Intake Form</button>
                </div>
            </div>
        </div>
    );
}
