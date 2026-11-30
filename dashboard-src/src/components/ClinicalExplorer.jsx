import React, { useState } from 'react';

const documentDatabase = {
    brochures: {
        title: "Clinical Brochures & Referrals",
        files: [
            {
                name: "Custom A5 Doctor Brochure (New)",
                filename: "../doctor_brochure_a5.html",
                desc: "Interactive double-sided A5 flyer template with dynamic presets for Orthopedics, Sports Med, Gynecologist, and General Public.",
                badges: [{ text: "Interactive", class: "badge-gold" }, { text: "Double-sided A5", class: "badge-teal" }]
            },
            {
                name: "Doctors Referral Brochure",
                filename: "../doctors_brochure.html",
                desc: "Visual clinical referral brochure for medical practitioners detailing evidence-based treatments and timeline.",
                badges: [{ text: "Print-ready", class: "badge-gold" }, { text: "2-Page A4", class: "badge-teal" }]
            },
            {
                name: "Service Brochure Cards",
                filename: "../service_brochure_cards.html",
                desc: "Musculoskeletal and spinal therapy service overview cards in brochure presentation mode.",
                badges: [{ text: "Printable", class: "" }, { text: "Card Layout", class: "badge-teal" }]
            }
        ]
    },
    visiting: {
        title: "Visiting Cards Collection",
        files: [
            {
                name: "Standard Visiting Card",
                filename: "../visiting_card.html",
                desc: "Standard double-sided clinic visiting card featuring doctor credentials, contact info, and logos.",
                badges: [{ text: "Double-sided", class: "badge-teal" }, { text: "Gold Theme", class: "badge-gold" }]
            },
            {
                name: "Visiting Card with Crop Marks",
                filename: "../visiting_card_cut.html",
                desc: "Print-ready double-sided visiting card with bleed borders and crop lines for professional printers.",
                badges: [{ text: "Bleed/Crop Marks", class: "badge-gold" }]
            },
            {
                name: "Minimalist Visiting Card",
                filename: "../visiting_card_minimal.html",
                desc: "Clean, text-focused minimalist visiting card focusing on typographic hierarchy and white space.",
                badges: [{ text: "Minimalist", class: "" }]
            },
            {
                name: "Visiting Card v1",
                filename: "../visiting_card_v1.html",
                desc: "Clinic visiting card option 1 containing complete address details.",
                badges: [{ text: "Variant", class: "" }]
            },
            {
                name: "Front & Back v1 Card",
                filename: "../visiting_card_fv1.html",
                desc: "Clinic visiting card variant featuring high-contrast text layouts.",
                badges: [{ text: "Variant v1", class: "" }]
            }
        ]
    },
    flyers: {
        title: "Marketing Flyers & Patient Record Cards",
        files: [
            {
                name: "A1 Inauguration Sunboard (New)",
                filename: "../inauguration_sunboard.html",
                desc: "Grand inauguration sunboard poster template in printable A1 size with theme adjustments.",
                badges: [{ text: "Printable A1", class: "badge-gold" }, { text: "Sunboard", class: "badge-teal" }]
            },
            {
                name: "Digital Clinic Flyer",
                filename: "../digital_flyer.html",
                desc: "Marketing flyer layout displaying treatment philosophies, WhatsApp booking details, and QR codes.",
                badges: [{ text: "Digital Flyer", class: "badge-teal" }, { text: "Responsive", class: "" }]
            },
            {
                name: "Patient History File Card",
                filename: "../patient_file_card.html",
                desc: "Functional record sheet to keep inside patient folders, tracking clinical diagnostics, history, and notes.",
                badges: [{ text: "Print-ready", class: "badge-gold" }, { text: "Patient Record", class: "badge-teal" }]
            },
            {
                name: "Clinic Intro Card",
                filename: "../intro_card.html",
                desc: "Short clinic informational intro card displaying core hours and primary booking channels.",
                badges: [{ text: "Intro Card", class: "" }]
            }
        ]
    },
    "cv-logos": {
        title: "Doctor Profile CV & Logo Assets",
        files: [
            {
                name: "Dr. Swetha DIY Lecturer Resume Builder (New)",
                filename: "../swetha_lecturer_resume.html",
                desc: "Interactive DIY academic resume builder for lecturer applications—add/reorder custom sections, tables, presets, themes, and export clean A4 PDFs.",
                badges: [{ text: "Interactive DIY", class: "badge-gold" }, { text: "Academic CV", class: "badge-teal" }]
            },
            {
                name: "Dr. Swetha Clinical CV",
                filename: "../clinical_cv.html",
                desc: "Musculoskeletal therapist professional curriculum vitae showcasing education, clinical experience, and skills.",
                badges: [{ text: "Printable", class: "badge-gold" }, { text: "Full CV", class: "badge-teal" }]
            },
            {
                name: "Refined Medical Logo",
                filename: "../clinical_medical_logo.html",
                desc: "A display page for the gold and navy Rod of Asclepius vector emblems created for clinic branding.",
                badges: [{ text: "SVG Logo", class: "badge-teal" }]
            },
            {
                name: "Developer/Staff Resume",
                filename: "../srinivasa_resume.html",
                desc: "Professional curriculum vitae layout containing development experience and technical credentials.",
                badges: [{ text: "Staff Profile", class: "" }]
            }
        ]
    }
};

export default function ClinicalExplorer() {
    const [activeFolder, setActiveFolder] = useState('brochures');
    const [searchQuery, setSearchQuery] = useState('');

    const handleFolderSelect = (folderKey) => {
        setActiveFolder(folderKey);
        setSearchQuery('');
    };

    const currentFolder = documentDatabase[activeFolder];
    const filteredFiles = currentFolder.files.filter(file => 
        file.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        file.desc.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div>
            <div className="section-header">
                <div className="section-title">
                    <h1>Clinical Documents Explorer</h1>
                    <p>Access evidence-based treatment plans, marketing materials, and visiting card layouts.</p>
                </div>
            </div>

            {/* Folders grid */}
            <div className="folder-grid">
                <div 
                    className={`folder-card ${activeFolder === 'brochures' ? 'active' : ''}`}
                    onClick={() => handleFolderSelect('brochures')}
                >
                    <div className="folder-icon">📂</div>
                    <div className="folder-title">Clinical Brochures</div>
                    <div className="folder-desc">Evidence-based flyers, custom A5 booklets, and practitioner guides.</div>
                </div>
                <div 
                    className={`folder-card ${activeFolder === 'visiting' ? 'active' : ''}`}
                    onClick={() => handleFolderSelect('visiting')}
                >
                    <div className="folder-icon">📂</div>
                    <div className="folder-title">Visiting Cards</div>
                    <div className="folder-desc">Double-sided visiting card template variants and print crop templates.</div>
                </div>
                <div 
                    className={`folder-card ${activeFolder === 'flyers' ? 'active' : ''}`}
                    onClick={() => handleFolderSelect('flyers')}
                >
                    <div className="folder-icon">📂</div>
                    <div className="folder-title">Marketing & Files</div>
                    <div className="folder-desc">Intro sheets, patient folder file sheets, and grand opening sunboard sizes.</div>
                </div>
                <div 
                    className={`folder-card ${activeFolder === 'cv-logos' ? 'active' : ''}`}
                    onClick={() => handleFolderSelect('cv-logos')}
                >
                    <div className="folder-icon">📂</div>
                    <div className="folder-title">CV & Clinical Logos</div>
                    <div className="folder-desc">Refined doctor credential matrices, clinical symbols, and design assets.</div>
                </div>
            </div>

            {/* Selected files browser */}
            <div className="admin-card files-section active">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px' }}>{currentFolder.title}</h3>
                    <input 
                        type="text" 
                        className="search-input" 
                        placeholder="Search files in folder..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                <div>
                    {filteredFiles.length === 0 ? (
                        <div style={{ color: 'var(--gray)', textAlign: 'center', padding: '20px' }}>No files matching query.</div>
                    ) : (
                        filteredFiles.map((file, idx) => (
                            <div className="file-item" key={idx}>
                                <div className="file-info">
                                    <div className="file-icon">📄</div>
                                    <div className="file-details">
                                        <h4>{file.name}</h4>
                                        <p>{file.desc}</p>
                                        {file.badges && file.badges.length > 0 && (
                                            <div className="badge-group">
                                                {file.badges.map((b, bIdx) => (
                                                    <span className={`file-badge ${b.class || ''}`} key={bIdx}>{b.text}</span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="file-actions">
                                    <a href={file.filename} target="_blank" rel="noreferrer" className="btn-action btn-action-outline">Open File</a>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
