import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabase';

const BLOG_CATEGORIES = [
    { value: 'General', label: 'General Health' },
    { value: 'Spine Health', label: 'Spine Health' },
    { value: 'Maternal Care', label: 'Antenatal & Postnatal' },
    { value: 'Yoga Therapy', label: 'Therapeutic Yoga' },
    { value: 'Sports Conditioning', label: 'Sports Rehab' }
];

const FALLBACK_COVER = 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&q=80&w=800';

function slugify(text) {
    return String(text || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '') || `post-${Date.now()}`;
}

function isVideoUrl(url) {
    if (!url) return false;
    const clean = url.split('?')[0].toLowerCase();
    return /\.(mp4|webm|ogg|mov)$/.test(clean) || url.includes('/video/') || url.startsWith('data:video/');
}

export default function BlogManager() {
    const [blogs, setBlogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState('');
    const [search, setSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');

    // View mode: 'list' | 'editor'
    const [mode, setMode] = useState('list');
    const [editingBlog, setEditingBlog] = useState(null);
    const [saving, setSaving] = useState(false);
    const [copiedSlug, setCopiedSlug] = useState('');

    // Editor fields
    const [title, setTitle] = useState('');
    const [slug, setSlug] = useState('');
    const [slugTouched, setSlugTouched] = useState(false);
    const [category, setCategory] = useState('Spine Health');
    const [author, setAuthor] = useState('Dr. Swetha R.M');
    const [summary, setSummary] = useState('');
    const [content, setContent] = useState('');
    const [coverUrl, setCoverUrl] = useState('');
    const [extraMediaUrl, setExtraMediaUrl] = useState('');
    const [coverFile, setCoverFile] = useState(null);
    const [extraFile, setExtraFile] = useState(null);
    const [coverPreview, setCoverPreview] = useState('');
    const [extraPreview, setExtraPreview] = useState('');

    // Preview modal
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const contentRef = useRef(null);

    const loadBlogs = async () => {
        setLoading(true);
        setErrorMsg('');
        try {
            if (!supabase) throw new Error('Supabase client is not configured.');
            const { data, error } = await supabase
                .from('blogs')
                .select('*')
                .order('created_at', { ascending: false });
            if (error) throw error;
            setBlogs(data || []);
        } catch (err) {
            console.error('Failed to load blogs:', err);
            setErrorMsg(err.message || 'Could not load blog posts.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadBlogs();
    }, []);

    const openEditor = (blog = null) => {
        setEditingBlog(blog);
        setTitle(blog?.title || '');
        setSlug(blog?.slug || '');
        setSlugTouched(!!blog?.slug);
        setCategory(blog?.category || 'Spine Health');
        setAuthor(blog?.author || 'Dr. Swetha R.M');
        setSummary(blog?.summary || '');
        setContent(blog?.content || '');
        const existingCover = blog?.media_urls?.[0] || '';
        const existingExtra = blog?.media_urls?.[1] || '';
        setCoverUrl(existingCover);
        setExtraMediaUrl(existingExtra);
        setCoverFile(null);
        setExtraFile(null);
        setCoverPreview(existingCover);
        setExtraPreview(existingExtra);
        setMode('editor');
    };

    const handleTitleChange = (val) => {
        setTitle(val);
        if (!slugTouched && !editingBlog) {
            setSlug(slugify(val));
        }
    };

    const handleFileSelect = (file, type) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            if (type === 'cover') {
                setCoverFile(file);
                setCoverPreview(e.target.result);
            } else {
                setExtraFile(file);
                setExtraPreview(e.target.result);
            }
        };
        reader.readAsDataURL(file);
    };

    const insertTag = (openTag, closeTag) => {
        const el = contentRef.current;
        if (!el) return;
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const selected = content.substring(start, end);
        const updated = content.substring(0, start) + openTag + selected + closeTag + content.substring(end);
        setContent(updated);
        requestAnimationFrame(() => {
            el.focus();
            el.selectionStart = start + openTag.length;
            el.selectionEnd = start + openTag.length + selected.length;
        });
    };

    const uploadMediaFile = async (file, folder, postSlug) => {
        const ext = (file.name.split('.').pop() || 'bin').toLowerCase();
        const filePath = `${folder}/${Date.now()}-${postSlug}.${ext}`;
        const { error } = await supabase.storage
            .from('blog-media')
            .upload(filePath, file, { cacheControl: '3600', upsert: true });
        if (error) throw error;
        const { data } = supabase.storage.from('blog-media').getPublicUrl(filePath);
        return data.publicUrl;
    };

    const handleSaveBlog = async (e) => {
        e.preventDefault();
        if (!supabase) return;
        if (!title.trim() || !summary.trim() || !content.trim()) {
            alert('Please fill out the Title, Summary, and Article Content.');
            return;
        }

        setSaving(true);
        try {
            let finalSlug = slugify(slug || title);
            if (!editingBlog && blogs.some(b => b.slug === finalSlug)) {
                finalSlug = `${finalSlug}-${Date.now().toString().slice(-4)}`;
            }

            let finalCover = coverUrl.trim();
            let finalExtra = extraMediaUrl.trim();

            if (coverFile) {
                finalCover = await uploadMediaFile(coverFile, 'headers', finalSlug);
            }
            if (extraFile) {
                finalExtra = await uploadMediaFile(extraFile, 'extra', finalSlug);
            }

            const mediaUrls = [];
            if (finalCover || finalExtra) {
                mediaUrls[0] = finalCover || '';
                if (finalExtra) mediaUrls[1] = finalExtra;
            }

            const payload = {
                title: title.trim(),
                slug: finalSlug,
                category,
                author: author.trim() || 'Dr. Swetha R.M',
                summary: summary.trim(),
                content: content.trim(),
                media_urls: mediaUrls
            };

            if (editingBlog) {
                const { error } = await supabase
                    .from('blogs')
                    .update(payload)
                    .eq('id', editingBlog.id);
                if (error) throw error;
            } else {
                const { error } = await supabase
                    .from('blogs')
                    .insert([payload]);
                if (error) throw error;
            }

            await loadBlogs();
            setMode('list');
            setEditingBlog(null);
            alert(editingBlog ? 'Article updated successfully!' : 'Article published live on physiyoga.in/blog.html!');
        } catch (err) {
            console.error('Error saving blog:', err);
            alert('Error saving article: ' + (err.message || 'Unknown error'));
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteBlog = async (blog) => {
        if (!confirm(`Permanently delete "${blog.title}"?`)) return;
        if (!supabase) return;
        try {
            const { error } = await supabase.from('blogs').delete().eq('id', blog.id);
            if (error) throw error;
            await loadBlogs();
        } catch (err) {
            alert('Failed to delete article: ' + err.message);
        }
    };

    const getLivePostUrl = (blog) => `${window.location.origin}/blog.html?post=${encodeURIComponent(blog.slug || blog.id)}`;

    const handleCopyPostLink = (blog) => {
        const url = getLivePostUrl(blog);
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(() => {
                setCopiedSlug(blog.slug || String(blog.id));
                setTimeout(() => setCopiedSlug(''), 2200);
            });
        } else {
            prompt('Article URL:', url);
        }
    };

    const handleShareWhatsApp = (blog) => {
        const url = getLivePostUrl(blog);
        const msg = `Read this clinical article by ${blog.author || 'Dr. Swetha R.M'} on Physiyoga:\n*${blog.title}*\n${url}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    };

    const filteredBlogs = blogs.filter(b => {
        const matchesCat = categoryFilter ? b.category === categoryFilter : true;
        const q = search.trim().toLowerCase();
        const matchesSearch = !q ||
            (b.title || '').toLowerCase().includes(q) ||
            (b.summary || '').toLowerCase().includes(q) ||
            (b.category || '').toLowerCase().includes(q);
        return matchesCat && matchesSearch;
    });

    const uniqueCategories = new Set(blogs.map(b => b.category).filter(Boolean)).size;

    return (
        <div>
            <div className="section-header">
                <div className="section-title">
                    <h1>Blog &amp; Patient Education Manager</h1>
                    <p>Write, edit, preview, and publish SEO clinical articles directly to physiyoga.in/blog.html.</p>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <a href="/blog.html" target="_blank" rel="noopener noreferrer" className="btn-action btn-action-outline">
                        🌐 Open Live Blog
                    </a>
                    {mode === 'list' ? (
                        <button type="button" className="btn-action btn-action-primary" onClick={() => openEditor(null)}>
                            <span>+</span> Write New Article
                        </button>
                    ) : (
                        <button type="button" className="btn-action btn-action-outline" onClick={() => setMode('list')}>
                            ← Back to Articles
                        </button>
                    )}
                </div>
            </div>

            {mode === 'list' ? (
                <>
                    {/* STATS */}
                    <div className="stats-grid">
                        <div className="stat-card">
                            <div className="stat-label">Published Articles</div>
                            <div className="stat-value">{blogs.length}</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-label">Active Categories</div>
                            <div className="stat-value teal">{uniqueCategories}</div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-label">Public Blog Feed</div>
                            <div className="stat-value" style={{ fontSize: '18px', color: '#15803d', marginTop: '6px' }}>● Connected</div>
                        </div>
                    </div>

                    {/* FILTER BAR & LIST */}
                    <div className="admin-card">
                        <div className="filter-bar">
                            <input
                                type="text"
                                className="search-input"
                                placeholder="Search articles by title or summary..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                            <select
                                className="search-input"
                                style={{ minWidth: '170px', width: 'auto' }}
                                value={categoryFilter}
                                onChange={e => setCategoryFilter(e.target.value)}
                            >
                                <option value="">All Categories</option>
                                {BLOG_CATEGORIES.map(c => (
                                    <option key={c.value} value={c.value}>{c.label}</option>
                                ))}
                            </select>
                            <button type="button" className="btn-action btn-action-outline" onClick={loadBlogs} style={{ marginLeft: 'auto' }}>
                                🔄 Refresh
                            </button>
                        </div>

                        {loading ? (
                            <div style={{ textAlign: 'center', color: 'var(--gray)', padding: '36px' }}>Loading published articles...</div>
                        ) : errorMsg ? (
                            <div style={{ textAlign: 'center', color: '#ef4444', padding: '28px', fontWeight: 600 }}>
                                {errorMsg}
                            </div>
                        ) : filteredBlogs.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '44px 20px', border: '2px dashed var(--gray-light)', borderRadius: '10px', color: 'var(--gray)' }}>
                                <div style={{ fontSize: '32px', marginBottom: '10px' }}>✍️</div>
                                <p style={{ fontSize: '15px', fontWeight: 600, color: 'var(--secondary)', marginBottom: '6px' }}>
                                    {blogs.length === 0 ? 'No articles published yet' : 'No articles match your search'}
                                </p>
                                <p style={{ fontSize: '13px', marginBottom: '16px' }}>
                                    Publish clinical guides on posture, pain relief, maternal physiotherapy, and sports rehab to attract local SEO traffic.
                                </p>
                                <button type="button" className="btn-action btn-action-primary" onClick={() => openEditor(null)}>
                                    + Write Your First Article
                                </button>
                            </div>
                        ) : (
                            <div>
                                {filteredBlogs.map(blog => {
                                    const cover = blog.media_urls?.[0] || FALLBACK_COVER;
                                    const dateStr = new Date(blog.created_at).toLocaleDateString('en-IN', {
                                        day: '2-digit', month: 'short', year: 'numeric'
                                    });
                                    const keyId = blog.slug || String(blog.id);

                                    return (
                                        <div className="file-item" key={blog.id} style={{ gap: '16px' }}>
                                            <div className="file-info" style={{ flex: 1 }}>
                                                <img
                                                    src={cover}
                                                    alt={blog.title}
                                                    style={{ width: '74px', height: '56px', objectFit: 'cover', borderRadius: '8px', flexShrink: 0, border: '1px solid var(--gray-light)' }}
                                                />
                                                <div className="file-details">
                                                    <h4>{blog.title}</h4>
                                                    <p>{blog.summary || 'No summary provided.'}</p>
                                                    <div className="badge-group">
                                                        <span className="file-badge badge-teal">{blog.category || 'General'}</span>
                                                        <span className="file-badge">{dateStr}</span>
                                                        <span className="file-badge">{blog.author || 'Dr. Swetha R.M'}</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                                <a href={`/blog.html?post=${encodeURIComponent(blog.slug || blog.id)}`} target="_blank" rel="noopener noreferrer" className="btn-action btn-action-outline" style={{ padding: '6px 10px', fontSize: '12px' }}>
                                                    👁️ Live
                                                </a>
                                                <button type="button" className="btn-action btn-action-outline" style={{ padding: '6px 10px', fontSize: '12px' }} onClick={() => handleCopyPostLink(blog)}>
                                                    {copiedSlug === keyId ? '✅ Copied' : '🔗 Link'}
                                                </button>
                                                <button type="button" className="btn-action" style={{ padding: '6px 10px', fontSize: '12px', background: '#dcfce7', color: '#15803d' }} onClick={() => handleShareWhatsApp(blog)}>
                                                    💬 Share
                                                </button>
                                                <button type="button" className="btn-action btn-action-teal" style={{ padding: '6px 10px', fontSize: '12px' }} onClick={() => openEditor(blog)}>
                                                    ✏️ Edit
                                                </button>
                                                <button type="button" className="btn-action" style={{ padding: '6px 10px', fontSize: '12px', background: '#fef2f2', color: '#ef4444' }} onClick={() => handleDeleteBlog(blog)}>
                                                    🗑️
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </>
            ) : (
                /* ARTICLE EDITOR */
                <form className="admin-card" onSubmit={handleSaveBlog}>
                    <h3 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', marginBottom: '20px', borderBottom: '1.5px solid var(--gray-light)', paddingBottom: '10px' }}>
                        {editingBlog ? `Editing: ${editingBlog.title}` : 'Write New Clinical Article'}
                    </h3>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginBottom: '16px' }}>
                        <div>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)', display: 'block', marginBottom: '5px' }}>Article Title *</label>
                            <input
                                type="text"
                                className="search-input"
                                style={{ width: '100%', minWidth: 0 }}
                                value={title}
                                onChange={e => handleTitleChange(e.target.value)}
                                placeholder="e.g. 5 Evidence-Based Exercises for Desk Neck Pain"
                                required
                            />
                        </div>
                        <div>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)', display: 'block', marginBottom: '5px' }}>URL Slug (auto-generated)</label>
                            <input
                                type="text"
                                className="search-input"
                                style={{ width: '100%', minWidth: 0 }}
                                value={slug}
                                onChange={e => { setSlugTouched(true); setSlug(e.target.value); }}
                                placeholder="5-exercises-desk-neck-pain"
                            />
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '16px' }}>
                        <div>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)', display: 'block', marginBottom: '5px' }}>Category *</label>
                            <select className="search-input" style={{ width: '100%', minWidth: 0 }} value={category} onChange={e => setCategory(e.target.value)} required>
                                {BLOG_CATEGORIES.map(c => (
                                    <option key={c.value} value={c.value}>{c.label}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)', display: 'block', marginBottom: '5px' }}>Author *</label>
                            <input type="text" className="search-input" style={{ width: '100%', minWidth: 0 }} value={author} onChange={e => setAuthor(e.target.value)} required />
                        </div>
                    </div>

                    <div style={{ marginBottom: '16px' }}>
                        <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)', display: 'block', marginBottom: '5px' }}>Short Summary (Shown on Blog Cards) *</label>
                        <textarea
                            className="search-input"
                            rows="2"
                            style={{ width: '100%', minWidth: 0 }}
                            value={summary}
                            onChange={e => setSummary(e.target.value)}
                            placeholder="Write a 1–2 sentence clinical teaser for patients..."
                            required
                        />
                    </div>

                    <div style={{ marginBottom: '18px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '8px' }}>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray)' }}>Article Content (HTML supported) *</label>
                            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                                {[
                                    { label: 'H3', open: '<h3>', close: '</h3>' },
                                    { label: 'Paragraph', open: '<p>', close: '</p>' },
                                    { label: 'Bold', open: '<strong>', close: '</strong>' },
                                    { label: 'Italic', open: '<em>', close: '</em>' },
                                    { label: 'Bullet List', open: '<ul>\n  <li>', close: '</li>\n</ul>' },
                                    { label: 'Quote', open: '<blockquote>', close: '</blockquote>' }
                                ].map(btn => (
                                    <button
                                        key={btn.label}
                                        type="button"
                                        className="btn-action btn-action-outline"
                                        style={{ padding: '4px 9px', fontSize: '11.5px' }}
                                        onClick={() => insertTag(btn.open, btn.close)}
                                    >
                                        {btn.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <textarea
                            ref={contentRef}
                            className="search-input"
                            rows="11"
                            style={{ width: '100%', minWidth: 0, lineHeight: 1.55 }}
                            value={content}
                            onChange={e => setContent(e.target.value)}
                            placeholder="<p>Start writing your evidence-based article here...</p>"
                            required
                        />
                    </div>

                    {/* MEDIA UPLOADS / URLS */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px dashed var(--gray-light)', marginBottom: '22px' }}>
                        <div>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--secondary)', display: 'block', marginBottom: '6px' }}>Featured Cover Image</label>
                            <input
                                type="file"
                                accept="image/*"
                                onChange={e => handleFileSelect(e.target.files?.[0], 'cover')}
                                style={{ fontSize: '12px', marginBottom: '8px', width: '100%' }}
                            />
                            <input
                                type="url"
                                className="search-input"
                                style={{ width: '100%', minWidth: 0, padding: '7px 10px', fontSize: '12px' }}
                                value={coverUrl}
                                onChange={e => { setCoverUrl(e.target.value); if (!coverFile) setCoverPreview(e.target.value); }}
                                placeholder="Or paste image URL (https://...)"
                            />
                            {coverPreview && (
                                <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <img src={coverPreview} alt="Cover preview" style={{ height: '48px', width: '76px', objectFit: 'cover', borderRadius: '6px' }} />
                                    <button type="button" className="btn-action" style={{ padding: '4px 8px', fontSize: '11px', color: '#ef4444', background: '#fef2f2' }} onClick={() => { setCoverFile(null); setCoverUrl(''); setCoverPreview(''); }}>
                                        Remove
                                    </button>
                                </div>
                            )}
                        </div>

                        <div>
                            <label style={{ fontSize: '11px', fontWeight: 700, color: 'var(--secondary)', display: 'block', marginBottom: '6px' }}>Optional Exercise Video or Secondary Image</label>
                            <input
                                type="file"
                                accept="image/*,video/*"
                                onChange={e => handleFileSelect(e.target.files?.[0], 'extra')}
                                style={{ fontSize: '12px', marginBottom: '8px', width: '100%' }}
                            />
                            <input
                                type="url"
                                className="search-input"
                                style={{ width: '100%', minWidth: 0, padding: '7px 10px', fontSize: '12px' }}
                                value={extraMediaUrl}
                                onChange={e => { setExtraMediaUrl(e.target.value); if (!extraFile) setExtraPreview(e.target.value); }}
                                placeholder="Or paste video / image URL (https://...)"
                            />
                            {extraPreview && (
                                <div style={{ marginTop: '8px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <span style={{ fontSize: '11.5px', color: '#0f766e', fontWeight: 600 }}>
                                        {isVideoUrl(extraPreview) ? '🎬 Video attached' : '🖼 Image attached'}
                                    </span>
                                    <button type="button" className="btn-action" style={{ padding: '4px 8px', fontSize: '11px', color: '#ef4444', background: '#fef2f2' }} onClick={() => { setExtraFile(null); setExtraMediaUrl(''); setExtraPreview(''); }}>
                                        Remove
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                        <button type="button" className="btn-action btn-action-outline" onClick={() => setMode('list')}>Cancel</button>
                        <button type="button" className="btn-action btn-action-teal" onClick={() => setIsPreviewOpen(true)}>👁️ Preview Article</button>
                        <button type="submit" className="btn-action btn-action-primary" disabled={saving}>
                            {saving ? 'Publishing...' : editingBlog ? '💾 Save Changes' : '🚀 Publish Article'}
                        </button>
                    </div>
                </form>
            )}

            {/* ARTICLE PREVIEW MODAL */}
            {isPreviewOpen && (
                <div className="modal active" onClick={(e) => { if (e.target === e.currentTarget) setIsPreviewOpen(false); }}>
                    <div className="modal-content" style={{ maxWidth: '780px', width: '95%', padding: 0, overflow: 'hidden' }}>
                        <button type="button" className="close-modal" onClick={() => setIsPreviewOpen(false)} style={{ color: '#fff', background: 'rgba(0,0,0,0.55)', width: '34px', height: '34px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10 }}>&times;</button>
                        <div style={{ height: '240px', backgroundImage: `url('${coverPreview || FALLBACK_COVER}')`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
                        <div style={{ padding: '28px', maxHeight: '62vh', overflowY: 'auto' }}>
                            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
                                <span className="file-badge badge-teal">{category}</span>
                                <span className="file-badge">{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
                            </div>
                            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '26px', color: 'var(--secondary)', marginBottom: '10px', lineHeight: 1.25 }}>
                                {title || 'Untitled Article'}
                            </h2>
                            <p style={{ fontSize: '13px', color: 'var(--gray)', paddingBottom: '14px', borderBottom: '1px solid var(--gray-light)', marginBottom: '18px' }}>
                                By <strong>{author || 'Dr. Swetha R.M'}</strong> &bull; Physiyoga Clinical Team
                            </p>
                            <div
                                style={{ lineHeight: 1.75, color: '#334155', fontSize: '14.5px' }}
                                dangerouslySetInnerHTML={{ __html: content || '<p>No content written yet.</p>' }}
                            />
                            {extraPreview && (
                                <div style={{ marginTop: '22px', borderTop: '1px solid var(--gray-light)', paddingTop: '16px' }}>
                                    {isVideoUrl(extraPreview) ? (
                                        <video controls src={extraPreview} style={{ width: '100%', borderRadius: '10px', maxHeight: '340px', background: '#000' }} />
                                    ) : (
                                        <img src={extraPreview} alt="Article media" style={{ width: '100%', borderRadius: '10px' }} />
                                    )}
                                </div>
                            )}
                            <div style={{ marginTop: '24px', textAlign: 'right' }}>
                                <button type="button" className="btn-action btn-action-outline" onClick={() => setIsPreviewOpen(false)}>Close Preview</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

