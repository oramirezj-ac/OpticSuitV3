import React, { useState, useEffect, useCallback, useRef } from 'react';
import PatientForm from './PatientForm';
import './PatientsIndex.css';
import './../users/UsersIndex.css'; // Reusing generic table styles
import { formatPhoneNumber, formatFolioDisplay, formatPatientName } from '../../utils/formatUtils';
import { formatDateLong } from '../../utils/dateUtils';
import { getPatients, getAuditPatients, getAuditYears } from '../../services/patientApi';

const EMPTY_SEARCH_FILTERS = {
    nombre: '',
    apellidoPaterno: '',
    apellidoMaterno: '',
    telefono: '',
    direccion: ''
};

const loadStoredSearchFilters = () => {
    try {
        const raw = sessionStorage.getItem('patientsSearchFilters');
        if (!raw) return { ...EMPTY_SEARCH_FILTERS };
        const parsed = JSON.parse(raw);
        return { ...EMPTY_SEARCH_FILTERS, ...parsed };
    } catch {
        return { ...EMPTY_SEARCH_FILTERS };
    }
};

const hasAnySearchFilter = (filters) =>
    Object.values(filters).some((value) => String(value || '').trim() !== '');

const PatientsIndex = ({ onNavigate }) => {
    // Tab State: 'recent', 'search', 'all', 'audit'
    const [activeTab, setActiveTab] = useState(() => sessionStorage.getItem('patientsActiveTab') || 'recent');

    // Data State
    const [patients, setPatients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Pagination & Multi-field Search State
    const [page, setPage] = useState(() => parseInt(sessionStorage.getItem('patientsPage')) || 1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalItems, setTotalItems] = useState(0);
    const [searchFilters, setSearchFilters] = useState(loadStoredSearchFilters);
    const [appliedSearchFilters, setAppliedSearchFilters] = useState(loadStoredSearchFilters);
    const [searchTrigger, setSearchTrigger] = useState(0);
    const nombreInputRef = useRef(null);

    // Modal State
    const [showModal, setShowModal] = useState(false);
    const [selectedPatient, setSelectedPatient] = useState(null);

    // Audit State
    const [auditYear, setAuditYear] = useState('');
    const [auditLetter, setAuditLetter] = useState('');
    const [availableYears, setAvailableYears] = useState([]);

    // Sync state to sessionStorage
    useEffect(() => {
        sessionStorage.setItem('patientsActiveTab', activeTab);
        sessionStorage.setItem('patientsPage', page.toString());
        if (hasAnySearchFilter(appliedSearchFilters)) {
            sessionStorage.setItem('patientsSearchFilters', JSON.stringify(appliedSearchFilters));
        } else {
            sessionStorage.removeItem('patientsSearchFilters');
        }
    }, [activeTab, page, appliedSearchFilters]);

    const fetchPatients = useCallback(async (currentTab, currentPage, filters = EMPTY_SEARCH_FILTERS) => {
        setLoading(true);
        setError(null);
        try {
            if (currentTab === 'recent') {
                const data = await getPatients({ page: 1, pageSize: 10 });
                setPatients(data.items || []);
                setTotalPages(data.totalPages || 1);
                setTotalItems(data.totalItems || 0);
            } else if (currentTab === 'all') {
                const data = await getPatients({ page: currentPage, pageSize: 30 });
                setPatients(data.items || []);
                setTotalPages(data.totalPages || 1);
                setTotalItems(data.totalItems || 0);
            } else if (currentTab === 'search') {
                if (!hasAnySearchFilter(filters)) {
                    setPatients([]);
                    setTotalPages(1);
                    setTotalItems(0);
                    setLoading(false);
                    return;
                }
                const data = await getPatients({ ...filters, page: currentPage, pageSize: 50 });
                setPatients(data.items || []);
                setTotalPages(data.totalPages || 1);
                setTotalItems(data.totalItems || 0);
            } else if (currentTab === 'audit') {
                if (!auditYear || !auditLetter) {
                    setPatients([]);
                    setTotalPages(1);
                    setTotalItems(0);
                    setLoading(false);
                    return;
                }
                const data = await getAuditPatients(auditYear, auditLetter);
                const list = Array.isArray(data) ? data : [];
                setPatients(list);
                setTotalPages(1);
                setTotalItems(list.length);
            }
        } catch (err) {
            console.error(err);
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [auditYear, auditLetter]);

    const fetchAvailableYears = useCallback(async () => {
        try {
            const years = await getAuditYears();
            setAvailableYears(years);
        } catch (e) {
            console.error("Failed to load years", e);
        }
    }, []);

    // Effect to refetch when tab, page, or submitted search changes
    useEffect(() => {
        if (activeTab === 'audit') {
            fetchAvailableYears();
            if (auditYear && auditLetter) {
                fetchPatients('audit', 1);
            } else {
                setPatients([]);
                setTotalItems(0);
                setLoading(false);
            }
        } else if (activeTab === 'search') {
            if (hasAnySearchFilter(appliedSearchFilters)) {
                fetchPatients('search', page, appliedSearchFilters);
            } else {
                setPatients([]);
                setTotalPages(1);
                setTotalItems(0);
                setLoading(false);
            }
        } else {
            fetchPatients(activeTab, page);
        }
    }, [activeTab, page, appliedSearchFilters, searchTrigger, auditYear, auditLetter, fetchPatients, fetchAvailableYears]);

    const handleTabChange = (tab) => {
        setActiveTab(tab);
        setPage(1); // Reset page on tab switch
        if (tab !== 'search') {
            setSearchFilters({ ...EMPTY_SEARCH_FILTERS });
            setAppliedSearchFilters({ ...EMPTY_SEARCH_FILTERS });
            sessionStorage.removeItem('patientsSearchFilters');
        }
    };

    const handleFilterChange = (e) => {
        const { name, value } = e.target;
        setSearchFilters((prev) => ({ ...prev, [name]: value }));
    };

    const handleClearField = (fieldName) => {
        setSearchFilters((prev) => ({ ...prev, [fieldName]: '' }));
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setPage(1);
        setAppliedSearchFilters({ ...searchFilters });
        setSearchTrigger((prev) => prev + 1);
    };

    const handleResetSearch = () => {
        setSearchFilters({ ...EMPTY_SEARCH_FILTERS });
        setAppliedSearchFilters({ ...EMPTY_SEARCH_FILTERS });
        setPatients([]);
        setPage(1);
        setTotalPages(1);
        setTotalItems(0);
        setError(null);
        sessionStorage.removeItem('patientsSearchFilters');
        nombreInputRef.current?.focus();
    };

    const handleCreate = () => {
        setSelectedPatient(null);
        setShowModal(true);
    };

    const handleEdit = (patient) => {
        setSelectedPatient(patient);
        setShowModal(true);
    };

    const requestDelete = (patient) => {
        onNavigate('patients-delete', { patientId: patient.id, patientName: formatPatientName(patient) });
    };

    const handleModalSuccess = () => {
        // Refresh current view
        if (activeTab === 'search') fetchPatients('search', page, appliedSearchFilters);
        else fetchPatients(activeTab, page);
    };

    const hasTypedFilter = hasAnySearchFilter(searchFilters);
    const hasSubmittedFilter = hasAnySearchFilter(appliedSearchFilters);

    return (
        <div className="patients-container">
            <div className="patients-header">
                <h2><span className="icon">👥</span> Pacientes</h2>
                <button className="btn-primary" onClick={handleCreate}>+ Nuevo Paciente</button>
            </div>

            {/* Tabs Navigation */}
            <div className="tabs-nav" style={{ marginBottom: '20px', display: 'flex', gap: '10px', borderBottom: '1px solid #e2e8f0' }}>
                <button
                    className={`tab-btn ${activeTab === 'recent' ? 'active' : ''}`}
                    onClick={() => handleTabChange('recent')}
                    style={{ padding: '10px 15px', border: 'none', background: 'none', borderBottom: activeTab === 'recent' ? '2px solid #3b82f6' : 'none', cursor: 'pointer', fontWeight: activeTab === 'recent' ? 'bold' : 'normal' }}
                >
                    Recientes
                </button>
                <button
                    className={`tab-btn ${activeTab === 'search' ? 'active' : ''}`}
                    onClick={() => handleTabChange('search')}
                    style={{ padding: '10px 15px', border: 'none', background: 'none', borderBottom: activeTab === 'search' ? '2px solid #3b82f6' : 'none', cursor: 'pointer', fontWeight: activeTab === 'search' ? 'bold' : 'normal' }}
                >
                    Búsqueda
                </button>
                <button
                    className={`tab-btn ${activeTab === 'all' ? 'active' : ''}`}
                    onClick={() => handleTabChange('all')}
                    style={{ padding: '10px 15px', border: 'none', background: 'none', borderBottom: activeTab === 'all' ? '2px solid #3b82f6' : 'none', cursor: 'pointer', fontWeight: activeTab === 'all' ? 'bold' : 'normal' }}
                >
                    Todos los Pacientes
                </button>
                <button
                    className={`tab-btn ${activeTab === 'audit' ? 'active' : ''}`}
                    onClick={() => handleTabChange('audit')}
                    style={{ padding: '10px 15px', border: 'none', background: 'none', borderBottom: activeTab === 'audit' ? '2px solid #3b82f6' : 'none', cursor: 'pointer', fontWeight: activeTab === 'audit' ? 'bold' : 'normal' }}
                >
                    Auditoría (Física)
                </button>
            </div>

            {/* Tab Content: Search */}
            {activeTab === 'search' && (
                <form className="patients-search-panel" onSubmit={handleSearchSubmit}>
                    <p className="patients-search-hint">
                        Llena uno o varios campos para filtrar pacientes. Presiona <strong>Enter</strong> o haz clic en <strong>Buscar</strong>.
                    </p>
                    <div className="patients-search-grid">
                        <div className="search-field">
                            <label htmlFor="search-nombre">Nombre</label>
                            <div className="search-input-wrap">
                                <input
                                    id="search-nombre"
                                    ref={nombreInputRef}
                                    type="text"
                                    name="nombre"
                                    className="form-input"
                                    placeholder="Ej. María, Juan..."
                                    value={searchFilters.nombre}
                                    onChange={handleFilterChange}
                                />
                                {searchFilters.nombre && (
                                    <button
                                        type="button"
                                        className="btn-clear-field"
                                        title="Limpiar nombre"
                                        aria-label="Limpiar nombre"
                                        onClick={() => handleClearField('nombre')}
                                    >
                                        &times;
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="search-field">
                            <label htmlFor="search-paterno">Apellido Paterno</label>
                            <div className="search-input-wrap">
                                <input
                                    id="search-paterno"
                                    type="text"
                                    name="apellidoPaterno"
                                    className="form-input"
                                    placeholder="Ej. Ramírez, López..."
                                    value={searchFilters.apellidoPaterno}
                                    onChange={handleFilterChange}
                                />
                                {searchFilters.apellidoPaterno && (
                                    <button
                                        type="button"
                                        className="btn-clear-field"
                                        title="Limpiar apellido paterno"
                                        aria-label="Limpiar apellido paterno"
                                        onClick={() => handleClearField('apellidoPaterno')}
                                    >
                                        &times;
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="search-field">
                            <label htmlFor="search-materno">Apellido Materno</label>
                            <div className="search-input-wrap">
                                <input
                                    id="search-materno"
                                    type="text"
                                    name="apellidoMaterno"
                                    className="form-input"
                                    placeholder="Ej. García, Hernández..."
                                    value={searchFilters.apellidoMaterno}
                                    onChange={handleFilterChange}
                                />
                                {searchFilters.apellidoMaterno && (
                                    <button
                                        type="button"
                                        className="btn-clear-field"
                                        title="Limpiar apellido materno"
                                        aria-label="Limpiar apellido materno"
                                        onClick={() => handleClearField('apellidoMaterno')}
                                    >
                                        &times;
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="search-field">
                            <label htmlFor="search-telefono">Teléfono</label>
                            <div className="search-input-wrap">
                                <input
                                    id="search-telefono"
                                    type="text"
                                    name="telefono"
                                    className="form-input"
                                    placeholder="Ej. 352 501..."
                                    value={searchFilters.telefono}
                                    onChange={handleFilterChange}
                                />
                                {searchFilters.telefono && (
                                    <button
                                        type="button"
                                        className="btn-clear-field"
                                        title="Limpiar teléfono"
                                        aria-label="Limpiar teléfono"
                                        onClick={() => handleClearField('telefono')}
                                    >
                                        &times;
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="search-field">
                            <label htmlFor="search-direccion">Domicilio</label>
                            <div className="search-input-wrap">
                                <input
                                    id="search-direccion"
                                    type="text"
                                    name="direccion"
                                    className="form-input"
                                    placeholder="Ej. Hidalgo 145, Centro..."
                                    value={searchFilters.direccion}
                                    onChange={handleFilterChange}
                                />
                                {searchFilters.direccion && (
                                    <button
                                        type="button"
                                        className="btn-clear-field"
                                        title="Limpiar domicilio"
                                        aria-label="Limpiar domicilio"
                                        onClick={() => handleClearField('direccion')}
                                    >
                                        &times;
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="search-actions">
                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={handleResetSearch}
                                disabled={!hasTypedFilter && !hasSubmittedFilter && patients.length === 0}
                            >
                                Nueva búsqueda
                            </button>
                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={!hasTypedFilter}
                            >
                                Buscar
                            </button>
                        </div>
                    </div>
                </form>
            )}

            {/* Tab Content: Audit */}
            {activeTab === 'audit' && (
                <div className="audit-filters" style={{ marginBottom: '20px', padding: '15px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                        <label style={{ fontSize: '0.9rem', fontWeight: '500', color: '#64748b' }}>Año de Venta</label>
                        <select
                            className="form-input"
                            value={auditYear}
                            onChange={(e) => setAuditYear(e.target.value)}
                            style={{ minWidth: '150px' }}
                        >
                            <option value="">Seleccione Año</option>
                            {availableYears.map(y => (
                                <option key={y} value={y}>{y}</option>
                            ))}
                        </select>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                        <label style={{ fontSize: '0.9rem', fontWeight: '500', color: '#64748b' }}>Inicial Apellido Paterno</label>
                        <select
                            className="form-input"
                            value={auditLetter}
                            onChange={(e) => setAuditLetter(e.target.value)}
                            style={{ minWidth: '150px' }}
                        >
                            <option value="">Seleccione Letra</option>
                            {/* A-Z options */}
                            {Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i)).map(char => (
                                <option key={char} value={char}>{char}</option>
                            ))}
                        </select>
                    </div>
                    <div style={{ alignSelf: 'flex-end' }}>
                        <button
                            className="btn-primary"
                            disabled={!auditYear || !auditLetter}
                            onClick={() => fetchPatients('audit', 1, '')}
                        >
                            Generar Auditoría
                        </button>
                    </div>
                </div>
            )}

            {/* Content Table */}
            {loading ? (
                <div className="loading-container"><div className="loader"></div></div>
            ) : error ? (
                <div className="alert alert-danger">{error}</div>
            ) : (
                <>
                    {activeTab === 'audit' && patients.length > 0 && (
                        <div className="search-results-meta">
                            Total de registros encontrados: <span className="search-results-count">{patients.length}</span>
                        </div>
                    )}
                    {activeTab === 'search' && hasSubmittedFilter && (
                        <div className="search-results-meta">
                            Resultados encontrados: <span className="search-results-count">{totalItems}</span>
                        </div>
                    )}
                    <div className="table-responsive">
                        <table className="modern-table">
                            <thead>
                                {activeTab === 'audit' ? (
                                    <tr>
                                        <th style={{ width: '80px' }}>REF</th>
                                        <th style={{ width: '120px' }}>Folio</th>
                                        <th>Población (Nombre Completo)</th>
                                        <th>Fecha de Venta</th>
                                    </tr>
                                ) : (
                                    <tr>
                                        <th>Nombre Completo</th>
                                        <th>Teléfono</th>
                                        {activeTab === 'search' && <th>Domicilio</th>}
                                        <th>Edad</th>
                                        <th>Acciones</th>
                                    </tr>
                                )}
                            </thead>
                            <tbody>
                                {patients.length > 0 ? (
                                    patients.map((item, index) => {
                                        // item is PatientDto normally, but PatientAuditDto in 'audit' tab
                                        if (activeTab === 'audit') {
                                            const refNumber = String(index + 1).padStart(2, '0');
                                            return (
                                                <tr key={`${item.patientId}-${item.folioFisico}-${index}`}>
                                                    <td style={{ color: '#64748b', fontWeight: '600' }}>
                                                        {auditLetter || 'A'}-{refNumber}
                                                    </td>
                                                    <td style={{ fontWeight: '600', color: '#1e293b' }}>
                                                        {formatFolioDisplay(item.folioFisico)}
                                                    </td>
                                                    <td style={{ fontWeight: '500' }}>
                                                        {formatPatientName(item)}
                                                    </td>
                                                    <td style={{ fontSize: '0.9rem' }}>
                                                        {formatDateLong(item.fechaVenta)}
                                                    </td>
                                                </tr>
                                            );
                                        }
                                        
                                        // Standard tabs layout
                                        return (
                                            <tr key={item.id}>
                                                <td style={{ fontWeight: '500' }}>
                                                    {formatPatientName(item)}
                                                </td>
                                                <td>{formatPhoneNumber(item.telefono) || '-'}</td>
                                                {activeTab === 'search' && (
                                                    <td className="patients-address-cell">{item.direccion || '-'}</td>
                                                )}
                                                <td>{item.edad ? `${item.edad} años` : '-'}</td>
                                                <td>
                                                    <button
                                                        className="btn-icon"
                                                        style={{ marginRight: '8px', cursor: 'pointer', background: 'none', border: 'none', fontSize: '1.2rem' }}
                                                        title="Ver Expediente"
                                                        onClick={() => onNavigate('patient-details', { patientId: item.id })}
                                                    >
                                                        📂
                                                    </button>
                                                    <button
                                                        className="btn-icon"
                                                        style={{ marginRight: '8px', cursor: 'pointer', background: 'none', border: 'none', fontSize: '1.2rem' }}
                                                        title="Nueva Consulta"
                                                        onClick={() => onNavigate('consultation-create', { 
                                                            patientId: item.id, 
                                                            patientName: formatPatientName(item) 
                                                        })}
                                                    >
                                                        ➕
                                                    </button>
                                                    <button className="btn-icon" style={{ marginRight: '8px', cursor: 'pointer', background: 'none', border: 'none', fontSize: '1.2rem' }} onClick={() => handleEdit(item)} title="Editar Paciente">✏️</button>
                                                    <button className="btn-icon" style={{ cursor: 'pointer', background: 'none', border: 'none', fontSize: '1.2rem' }} onClick={() => requestDelete(item)} title="Eliminar Paciente">🗑️</button>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={activeTab === 'search' ? 5 : 4} className="empty-state">
                                            {activeTab === 'search' && !hasSubmittedFilter
                                                ? 'Ingrese al menos un campo para buscar.'
                                                : 'No se encontraron registros.'}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Controls for 'all' and 'search' tabs */}
                    {(activeTab === 'all' || activeTab === 'search') && totalPages > 1 && (
                        <div className="pagination-controls" style={{ marginTop: '20px', display: 'flex', justifyContent: 'center', gap: '10px', alignItems: 'center' }}>
                            <button
                                className="btn-secondary"
                                disabled={page <= 1}
                                onClick={() => setPage(p => Math.max(1, p - 1))}
                            >
                                Anterior
                            </button>
                            <span>Página {page} de {totalPages}</span>
                            <button
                                className="btn-secondary"
                                disabled={page >= totalPages}
                                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                            >
                                Siguiente
                            </button>
                        </div>
                    )}
                </>
            )}

            {showModal && (
                <PatientForm
                    patient={selectedPatient}
                    onClose={() => setShowModal(false)}
                    onSuccess={handleModalSuccess}
                    onNavigate={onNavigate}
                />
            )}
        </div>
    );
};

export default PatientsIndex;
