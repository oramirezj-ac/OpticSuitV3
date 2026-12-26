import React, { useState, useEffect } from 'react';
import { useConfig } from '../../context/ConfigContext';
import { authService } from '../../services/authService';
import { apiClient } from '../../services/apiClient';

const SystemCustomization = ({ onNavigate }) => {
    const { config, reloadConfig } = useConfig();
    const [formData, setFormData] = useState({
        id: null,
        nombreOptica: '',
        eslogan: '',
        logoUrl: '',
        colorPrimario: '#007bff',
        colorSecundario: '#6c757d',
        colorAcento: '#28a745',
        colorTextoBase: '#212529',
        direccion: '',
        telefono: '',
        emailContacto: ''
    });
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState(null);

    // Mockup Interactive States
    const [hoverLentes, setHoverLentes] = useState(false);
    const [hoverMedico, setHoverMedico] = useState(false);
    const [hoverLogout, setHoverLogout] = useState(false);
    const [hoverSalir, setHoverSalir] = useState(false);

    // Multi-tenant Root Logic
    const [isRoot, setIsRoot] = useState(false);
    const [schemas, setSchemas] = useState([]);
    const [targetTenant, setTargetTenant] = useState(''); // Empty = My own tenant

    // Check role and load schemas
    useEffect(() => {
        const roles = authService.getUserRoles();
        if (roles.includes('Root')) {
            setIsRoot(true);
            fetchSchemas();
        }
    }, []);

    // Load config (reload when targetTenant changes)
    useEffect(() => {
        loadTargetConfig();
    }, [targetTenant, config]); // Reload if global config updates OR tenant changes

    const fetchSchemas = async () => {
        try {
            const list = await apiClient.get('/api/configuracion/schemas');
            setSchemas(list);
        } catch (err) {
            console.error("Error fetching schemas", err);
        }
    };

    const loadTargetConfig = async () => {
        // If no target tenant selected (and not loaded default yet), use context config
        if (!targetTenant && config) {
            populateForm(config);
            return;
        }

        // If specific tenant selected, fetch IT
        if (targetTenant) {
            setLoading(true);
            try {
                const headers = { 'X-Tenant-ID': targetTenant };
                const data = await apiClient.get('/api/configuracion', headers);
                populateForm(data);
            } catch (err) {
                console.error(err);
                // Reset if not found (new config)
                populateForm({});
            } finally {
                setLoading(false);
            }
        }
    };

    const populateForm = (data) => {
        setFormData(prev => ({
            ...prev,
            id: data.id || null,
            nombreOptica: data.nombreOptica || '',
            eslogan: data.eslogan || '',
            logoUrl: data.logoUrl || '',
            colorPrimario: data.colorPrimario || '#007bff',
            colorSecundario: data.colorSecundario || '#6c757d',
            colorAcento: data.colorAcento || '#28a745',
            colorTextoBase: data.colorTextoBase || '#212529',
            direccion: data.direccion || '',
            telefono: data.telefono || '',
            emailContacto: data.emailContacto || ''
        }));
    };

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSave = async () => {
        setLoading(true);
        setMessage(null);
        try {
            const headers = {};

            // Inject Override Header if Root selected a tenant
            if (targetTenant) {
                headers['X-Tenant-ID'] = targetTenant;
            }

            // Prepare payload - remove ID if null/empty to avoid 400 Bad Request
            const payload = { ...formData };
            if (!payload.id) {
                delete payload.id;
            }

            await apiClient.put('/api/configuracion', payload, headers);
            
            setMessage({ type: 'success', text: `¡Configuración guardada para ${targetTenant || 'tu óptica'}!` });

            // Only reload global context if we edited OUR OWN tenant
            if (!targetTenant) {
                if (reloadConfig) reloadConfig();
            }
        } catch (error) {
            console.error(error);
            setMessage({ type: 'error', text: error.message || 'Error al guardar la configuración.' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: '30px' }}>
                <button onClick={() => onNavigate('dashboard')} style={{ background: 'none', border: 'none', fontSize: '1.2em', cursor: 'pointer', marginRight: '15px' }}>← Atrás</button>
                <h1 style={{ margin: 0, fontSize: '1.8em' }}>🎨 Personalizar Sistema</h1>
            </div>

            {/* ROOT SELECTOR */}
            {isRoot && (
                <div style={{ background: '#f1f5f9', padding: '15px', borderRadius: '8px', marginBottom: '20px', border: '1px solid #cbd5e1' }}>
                    <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '10px' }}>🛠️ [Root] Seleccionar Óptica a Editar:</label>
                    <select
                        value={targetTenant}
                        onChange={(e) => setTargetTenant(e.target.value)}
                        style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #94a3b8' }}
                    >
                        <option value="">-- Mi Óptica Actual --</option>
                        {schemas.map(s => (
                            <option key={s} value={s}>{s.toUpperCase()}</option>
                        ))}
                    </select>
                </div>
            )}

            {message && (
                <div style={{
                    padding: '15px',
                    borderRadius: '8px',
                    marginBottom: '20px',
                    fontWeight: 'bold',
                    background: message.type === 'success' ? '#dcfce7' : '#fee2e2',
                    color: message.type === 'success' ? '#166534' : '#991b1b',
                    border: `1px solid ${message.type === 'success' ? '#86efac' : '#fecaca'}`
                }}>
                    {message.text}
                </div>
            )}

            <div style={{ background: '#fff', padding: '25px', borderRadius: '12px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>

                <h3 style={{ borderBottom: '2px solid #f1f5f9', paddingBottom: '10px', marginBottom: '20px', color: '#475569' }}>Identidad de Marca</h3>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px', marginBottom: '20px' }}>
                    <div className="form-group">
                        <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>Nombre de la Óptica</label>
                        <input type="text" name="nombreOptica" value={formData.nombreOptica} onChange={handleChange} className="form-control" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                    </div>
                    <div className="form-group">
                        <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>Eslogan</label>
                        <input type="text" name="eslogan" value={formData.eslogan} onChange={handleChange} className="form-control" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                    </div>
                    <div className="form-group">
                        <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>URL del Logotipo</label>
                        <input type="text" name="logoUrl" value={formData.logoUrl} onChange={handleChange} className="form-control" placeholder="https://ejemplo.com/logo.png" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '20px', marginBottom: '30px' }}>
                    <div className="form-group">
                        <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>Teléfono</label>
                        <input type="text" name="telefono" value={formData.telefono} onChange={handleChange} className="form-control" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                    </div>
                    <div className="form-group">
                        <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>Email Contacto</label>
                        <input type="text" name="emailContacto" value={formData.emailContacto} onChange={handleChange} className="form-control" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                    </div>
                    <div className="form-group">
                        <label style={{ display: 'block', marginBottom: '5px', fontWeight: '500' }}>Dirección Corta</label>
                        <input type="text" name="direccion" value={formData.direccion} onChange={handleChange} className="form-control" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1' }} />
                    </div>
                </div>

                <h3 style={{ borderBottom: '2px solid #f1f5f9', paddingBottom: '10px', marginBottom: '20px', color: '#475569' }}>Paleta de Colores</h3>

                <div style={{ display: 'flex', gap: '30px', flexWrap: 'wrap', marginBottom: '20px' }}>

                    {/* COLOR PICKERS COLUMN */}
                    <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', justifyContent: 'center', flex: '1 1 300px', maxWidth: '350px' }}>
                        <div style={{ textAlign: 'center', width: '130px' }}>
                            <label style={{ display: 'block', marginBottom: '10px', fontWeight: 'bold', fontSize: '0.95rem' }}>Principal</label>
                            <div style={{ position: 'relative', width: '70px', height: '70px', borderRadius: '50%', overflow: 'hidden', border: '4px solid #f1f5f9', margin: '0 auto', boxShadow: '0 2px 5px rgba(0,0,0,0.1)' }}>
                                <input
                                    type="color"
                                    name="colorPrimario"
                                    value={formData.colorPrimario}
                                    onChange={handleChange}
                                    style={{
                                        position: 'absolute', top: '-50%', left: '-50%', width: '200%', height: '200%',
                                        padding: 0, margin: 0, border: 'none', cursor: 'pointer'
                                    }}
                                />
                            </div>
                            <span style={{ display: 'block', marginTop: '8px', fontFamily: 'monospace', fontSize: '0.85rem', color: '#64748b' }}>{formData.colorPrimario}</span>
                        </div>

                        <div style={{ textAlign: 'center', width: '130px' }}>
                            <label style={{ display: 'block', marginBottom: '10px', fontWeight: 'bold', fontSize: '0.95rem' }}>Secundario</label>
                            <div style={{ position: 'relative', width: '70px', height: '70px', borderRadius: '50%', overflow: 'hidden', border: '4px solid #f1f5f9', margin: '0 auto', boxShadow: '0 2px 5px rgba(0,0,0,0.1)' }}>
                                <input
                                    type="color"
                                    name="colorSecundario"
                                    value={formData.colorSecundario}
                                    onChange={handleChange}
                                    style={{
                                        position: 'absolute', top: '-50%', left: '-50%', width: '200%', height: '200%',
                                        padding: 0, margin: 0, border: 'none', cursor: 'pointer'
                                    }}
                                />
                            </div>
                            <span style={{ display: 'block', marginTop: '8px', fontFamily: 'monospace', fontSize: '0.85rem', color: '#64748b' }}>{formData.colorSecundario}</span>
                        </div>

                        <div style={{ textAlign: 'center', width: '130px' }}>
                            <label style={{ display: 'block', marginBottom: '10px', fontWeight: 'bold', fontSize: '0.95rem' }}>Acento / Éxito</label>
                            <div style={{ position: 'relative', width: '70px', height: '70px', borderRadius: '50%', overflow: 'hidden', border: '4px solid #f1f5f9', margin: '0 auto', boxShadow: '0 2px 5px rgba(0,0,0,0.1)' }}>
                                <input
                                    type="color"
                                    name="colorAcento"
                                    value={formData.colorAcento}
                                    onChange={handleChange}
                                    style={{
                                        position: 'absolute', top: '-50%', left: '-50%', width: '200%', height: '200%',
                                        padding: 0, margin: 0, border: 'none', cursor: 'pointer'
                                    }}
                                />
                            </div>
                            <span style={{ display: 'block', marginTop: '8px', fontFamily: 'monospace', fontSize: '0.85rem', color: '#64748b' }}>{formData.colorAcento}</span>
                        </div>

                        <div style={{ textAlign: 'center', width: '130px' }}>
                            <label style={{ display: 'block', marginBottom: '10px', fontWeight: 'bold', fontSize: '0.95rem' }}>Texto Base</label>
                            <div style={{ position: 'relative', width: '70px', height: '70px', borderRadius: '50%', overflow: 'hidden', border: '4px solid #f1f5f9', margin: '0 auto', boxShadow: '0 2px 5px rgba(0,0,0,0.1)' }}>
                                <input
                                    type="color"
                                    name="colorTextoBase"
                                    value={formData.colorTextoBase}
                                    onChange={handleChange}
                                    style={{
                                        position: 'absolute', top: '-50%', left: '-50%', width: '200%', height: '200%',
                                        padding: 0, margin: 0, border: 'none', cursor: 'pointer'
                                    }}
                                />
                            </div>
                            <span style={{ display: 'block', marginTop: '8px', fontFamily: 'monospace', fontSize: '0.85rem', color: '#64748b' }}>{formData.colorTextoBase}</span>
                        </div>
                    </div>

                    {/* LIVE INTERACTIVE PREVIEW */}
                    <div style={{
                        flex: '1 1 350px',
                        padding: '20px',
                        background: '#f8fafc',
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)',
                        minWidth: '320px'
                    }}>
                        <h4 style={{
                            margin: '0 0 14px 0',
                            fontSize: '0.8rem',
                            fontWeight: '700',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            color: '#64748b',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px'
                        }}>
                            ✨ Vista Previa en Tiempo Real
                        </h4>

                        {/* Miniature App Frame */}
                        <div style={{
                            width: '100%',
                            border: '1px solid #cbd5e1',
                            borderRadius: '10px',
                            overflow: 'hidden',
                            boxShadow: '0 6px 16px -4px rgba(0,0,0,0.08)',
                            background: '#f1f5f9',
                            display: 'flex',
                            flexDirection: 'column',
                            aspectRatio: '16/10'
                        }}>
                            {/* Window Top Bar / Header */}
                            <div style={{
                                background: '#fff',
                                borderBottom: '1px solid #e2e8f0',
                                padding: '6px 12px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: '0.6rem',
                                height: '30px',
                                userSelect: 'none'
                            }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ef4444' }} />
                                    <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#f59e0b' }} />
                                    <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} />
                                    <span style={{ marginLeft: '6px', color: '#94a3b8', fontWeight: '600', fontSize: '0.55rem' }}>
                                        /dashboard
                                    </span>
                                </div>

                                {/* Mock Header Logout */}
                                <button 
                                    onMouseEnter={() => setHoverSalir(true)}
                                    onMouseLeave={() => setHoverSalir(false)}
                                    style={{
                                        background: hoverSalir ? 'rgba(239, 68, 68, 0.08)' : 'transparent',
                                        border: hoverSalir ? '1px solid rgba(239, 68, 68, 0.2)' : '1px solid #cbd5e1',
                                        color: hoverSalir ? '#ef4444' : '#64748b',
                                        padding: '2px 6px',
                                        borderRadius: '5px',
                                        fontSize: '0.5rem',
                                        fontWeight: '700',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '2px',
                                        transform: hoverSalir ? 'translateY(-0.5px)' : 'none',
                                        boxShadow: hoverSalir ? '0 1px 4px rgba(239, 68, 68, 0.04)' : 'none',
                                        transition: 'all 0.2s ease'
                                    }}
                                >
                                    🚪 Salir
                                </button>
                            </div>

                            {/* Main Frame Layout (Sidebar + Content) */}
                            <div style={{ display: 'flex', flexGrow: 1, overflow: 'hidden' }}>
                                {/* Mini Sidebar */}
                                <div style={{
                                    width: '35%',
                                    background: formData.colorPrimario,
                                    color: '#ffffff',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    padding: '8px 6px',
                                    justifyContent: 'space-between',
                                    borderRight: '1px solid rgba(0,0,0,0.05)',
                                    transition: 'background 0.3s ease'
                                }}>
                                    <div>
                                        {/* Logo and Brand in Sidebar */}
                                        <div style={{
                                            padding: '2px 4px 8px 4px',
                                            borderBottom: '1px solid rgba(255,255,255,0.08)',
                                            marginBottom: '8px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '4px',
                                            overflow: 'hidden'
                                        }}>
                                            {formData.logoUrl ? (
                                                <img 
                                                    src={formData.logoUrl} 
                                                    alt="Logo" 
                                                    style={{ height: '14px', maxWidth: '30px', objectFit: 'contain', borderRadius: '1px' }} 
                                                    onError={(e) => {
                                                        e.target.style.display = 'none';
                                                    }}
                                                />
                                            ) : null}
                                            <span style={{
                                                fontSize: '0.55rem',
                                                fontWeight: '800',
                                                color: '#ffffff',
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis'
                                            }}>
                                                {formData.nombreOptica || 'Mi Óptica'}
                                            </span>
                                        </div>

                                        {/* Navigation Links Mock */}
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                            {/* Active link */}
                                            <div style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                padding: '4px 6px',
                                                borderRadius: '4px',
                                                background: 'rgba(255, 255, 255, 0.15)',
                                                fontSize: '0.5rem',
                                                fontWeight: '700',
                                                color: '#ffffff',
                                                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                                            }}>
                                                <span style={{ color: '#ffffff', marginRight: '3px', fontSize: '0.55rem' }}>📊</span>
                                                Dashboard
                                            </div>

                                            {/* Inactive links */}
                                            <div 
                                                onMouseEnter={() => setHoverLentes(true)}
                                                onMouseLeave={() => setHoverLentes(false)}
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    padding: '4px 6px',
                                                    borderRadius: '4px',
                                                    fontSize: '0.5rem',
                                                    fontWeight: '500',
                                                    color: hoverLentes ? '#ffffff' : 'rgba(255, 255, 255, 0.75)',
                                                    background: hoverLentes ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
                                                    transform: hoverLentes ? 'translateX(2px)' : 'none',
                                                    transition: 'all 0.2s ease',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                <span style={{ marginRight: '3px', opacity: hoverLentes ? 1 : 0.7 }}>👓</span>
                                                Lentes
                                            </div>
                                            <div 
                                                onMouseEnter={() => setHoverMedico(true)}
                                                onMouseLeave={() => setHoverMedico(false)}
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    padding: '4px 6px',
                                                    borderRadius: '4px',
                                                    fontSize: '0.5rem',
                                                    fontWeight: '500',
                                                    color: hoverMedico ? '#ffffff' : 'rgba(255, 255, 255, 0.75)',
                                                    background: hoverMedico ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
                                                    transform: hoverMedico ? 'translateX(2px)' : 'none',
                                                    transition: 'all 0.2s ease',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                <span style={{ marginRight: '3px', opacity: hoverMedico ? 1 : 0.7 }}>🩺</span>
                                                Médico
                                            </div>
                                        </div>
                                    </div>

                                    {/* Sidebar Logout Mock */}
                                    <div style={{
                                        borderTop: '1px solid rgba(255,255,255,0.06)',
                                        paddingTop: '4px'
                                    }}>
                                        <div 
                                            onMouseEnter={() => setHoverLogout(true)}
                                            onMouseLeave={() => setHoverLogout(false)}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                padding: '4px 6px',
                                                borderRadius: '4px',
                                                fontSize: '0.5rem',
                                                fontWeight: '600',
                                                color: hoverLogout ? '#dc2626' : 'rgba(255, 255, 255, 0.65)',
                                                background: hoverLogout ? '#ffffff' : 'transparent',
                                                boxShadow: hoverLogout ? '0 2px 5px rgba(0,0,0,0.08)' : 'none',
                                                transform: hoverLogout ? 'translateX(2px)' : 'none',
                                                transition: 'all 0.2s ease',
                                                cursor: 'pointer',
                                                userSelect: 'none'
                                            }}
                                        >
                                            <span style={{ marginRight: '3px' }}>🚪</span>
                                            Cerrar Sesión
                                        </div>
                                    </div>
                                </div>

                                {/* Mini Content Panel */}
                                <div style={{
                                    flexGrow: 1,
                                    background: '#f8fafc',
                                    padding: '8px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '8px',
                                    overflowY: 'auto'
                                }}>
                                    {/* Mini Dashboard Hero Banner */}
                                    <div style={{
                                        background: `linear-gradient(135deg, ${formData.colorPrimario} 0%, ${formData.colorPrimario}dd 100%)`,
                                        padding: '8px',
                                        borderRadius: '6px',
                                        color: '#ffffff',
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        boxShadow: '0 1px 4px rgba(0,0,0,0.03)'
                                    }}>
                                        <div>
                                            <div style={{ fontSize: '0.55rem', fontWeight: '800' }}>Panel General</div>
                                            <div style={{ fontSize: '0.4rem', opacity: 0.7, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '80px' }}>
                                                {formData.eslogan || 'Tu eslogan aquí'}
                                            </div>
                                        </div>

                                        {/* Mock Active Hero Tabs */}
                                        <div style={{ 
                                            display: 'flex', 
                                            gap: '2px', 
                                            background: 'rgba(15, 23, 42, 0.4)', 
                                            padding: '2px', 
                                            borderRadius: '5px',
                                            border: '1px solid rgba(255, 255, 255, 0.1)',
                                            backdropFilter: 'blur(4px)'
                                        }}>
                                            <div style={{
                                                fontSize: '0.38rem',
                                                padding: '1.5px 4px',
                                                borderRadius: '3.5px',
                                                background: '#ffffff',
                                                color: formData.colorPrimario,
                                                fontWeight: '800',
                                                boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                                            }}>
                                                👓 Lentes
                                            </div>
                                            <div style={{
                                                fontSize: '0.38rem',
                                                padding: '1.5px 4px',
                                                borderRadius: '3.5px',
                                                background: 'transparent',
                                                color: 'rgba(255, 255, 255, 0.8)',
                                                fontWeight: '600'
                                            }}>
                                                🩺 Médico
                                            </div>
                                        </div>
                                    </div>

                                    {/* Text and Actions elements */}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                        {/* Title affected by colorTextoBase */}
                                        <div style={{
                                            fontSize: '0.55rem',
                                            fontWeight: '700',
                                            color: formData.colorTextoBase,
                                            transition: 'color 0.3s ease'
                                        }}>
                                            Ventas Recientes
                                        </div>

                                        {/* Mini Card container */}
                                        <div style={{
                                            background: '#ffffff',
                                            border: '1px solid #cbd5e1',
                                            borderRadius: '4px',
                                            padding: '6px',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '4px',
                                            boxShadow: '0 1px 2px rgba(0,0,0,0.01)'
                                        }}>
                                            {/* Normal text with colorTextoBase */}
                                            <div style={{
                                                fontSize: '0.45rem',
                                                color: formData.colorTextoBase,
                                                opacity: 0.8,
                                                lineHeight: 1.2
                                            }}>
                                                Se registraron nuevos lentes de contacto con filtro UV.
                                            </div>

                                            {/* Preview of Interactive buttons inside content */}
                                            <div style={{ display: 'flex', gap: '4px' }}>
                                                {/* Primary Button */}
                                                <button style={{
                                                    background: formData.colorPrimario,
                                                    color: '#ffffff',
                                                    border: 'none',
                                                    padding: '3px 6px',
                                                    borderRadius: '3px',
                                                    fontSize: '0.4rem',
                                                    fontWeight: '700'
                                                }}>
                                                    Aceptar
                                                </button>

                                                {/* Secondary Button */}
                                                <button style={{
                                                    background: 'transparent',
                                                    color: formData.colorSecundario,
                                                    border: `1px solid ${formData.colorSecundario}`,
                                                    padding: '3px 6px',
                                                    borderRadius: '3px',
                                                    fontSize: '0.4rem',
                                                    fontWeight: '700'
                                                }}>
                                                    Cancelar
                                                </button>
                                            </div>
                                        </div>

                                        {/* Success Alert mockup using colorAcento */}
                                        <div style={{
                                            background: `color-mix(in srgb, ${formData.colorAcento} 12%, white)`,
                                            border: `1px solid ${formData.colorAcento}44`,
                                            borderRadius: '4px',
                                            padding: '4px 6px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '4px'
                                        }}>
                                            <span style={{ fontSize: '0.5rem', color: formData.colorAcento }}>✅</span>
                                            <span style={{
                                                fontSize: '0.42rem',
                                                fontWeight: '700',
                                                color: `color-mix(in srgb, ${formData.colorAcento} 85%, black)`
                                            }}>
                                                ¡Guardado con éxito!
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Label explanation of color mappings */}
                        <div style={{
                            marginTop: '12px',
                            background: '#fff',
                            borderRadius: '6px',
                            padding: '8px 10px',
                            border: '1px solid #e2e8f0',
                            fontSize: '0.7rem',
                            color: '#64748b',
                            lineHeight: '1.3'
                        }}>
                            🎨 <strong>Distribución del Color en Tiempo Real:</strong>
                            <ul style={{ margin: '4px 0 0 0', paddingLeft: '14px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                <li><span style={{ color: formData.colorPrimario, fontWeight: '700' }}>● Principal:</span> Domina la marca, sidebar, banner e inicio de acciones.</li>
                                <li><span style={{ color: formData.colorSecundario, fontWeight: '700' }}>● Secundario:</span> Aplica a botones cancelar/alternativos y bordes.</li>
                                <li><span style={{ color: formData.colorAcento, fontWeight: '700' }}>● Acento / Éxito:</span> Alertas de éxito, badges y estados positivos.</li>
                                <li><span style={{ color: formData.colorTextoBase, fontWeight: '700' }}>● Texto Base:</span> Legibilidad del texto principal y títulos en la app.</li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '30px', paddingTop: '20px', borderTop: '1px solid #f1f5f9' }}>
                    <button
                        onClick={handleSave}
                        disabled={loading}
                        style={{
                            background: '#0f172a',
                            color: '#fff',
                            border: 'none',
                            padding: '12px 24px',
                            borderRadius: '8px',
                            fontSize: '1em',
                            fontWeight: '600',
                            cursor: loading ? 'not-allowed' : 'pointer',
                            opacity: loading ? 0.7 : 1
                        }}
                    >
                        {loading ? 'Guardando...' : '💾 Guardar Cambios'}
                    </button>
                </div>

            </div>
        </div>
    );
};

export default SystemCustomization;
