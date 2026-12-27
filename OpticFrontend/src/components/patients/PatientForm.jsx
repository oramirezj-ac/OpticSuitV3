import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import './../users/UserForm.css'; // Reutilizamos estilos del modal
import SuccessOverlay from '../common/SuccessOverlay';
import { calculateAgeFromDate, calculateDateFromAge, formatDateForInput, getTodayLocalDate } from '../../utils/dateUtils';
import { formatPatientName } from '../../utils/formatUtils';
import { checkDuplicates, createPatient, updatePatient } from '../../services/patientApi';

const PatientForm = ({ patient, onClose, onSuccess, onNavigate }) => {
    const [formData, setFormData] = useState({
        nombre: '',
        apellidoPaterno: '',
        apellidoMaterno: '',
        telefono: '',
        email: '',
        direccion: '',
        fechaNacimiento: '',
        edad: '',
        ocupacion: '',
        notas: '',
        fechaRegistro: '', // New field for historical data capture
        estaActivo: true
    });
    const [loading, setLoading] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);
    const [error, setError] = useState(null);
    const [isEstimatedDob, setIsEstimatedDob] = useState(false);

    useEffect(() => {
        if (patient) {
            const formattedDob = formatDateForInput(patient.fechaNacimiento);
            const computedAge = patient.edad ?? calculateAgeFromDate(formattedDob);
            setFormData({
                nombre: patient.nombre || '',
                apellidoPaterno: patient.apellidoPaterno || '',
                apellidoMaterno: patient.apellidoMaterno || '',
                telefono: patient.telefono || '',
                email: patient.email || '',
                direccion: patient.direccion || '',
                fechaNacimiento: formattedDob,
                edad: computedAge !== null && computedAge !== undefined ? computedAge : '',
                ocupacion: patient.ocupacion || '',
                notas: patient.notas || '',
                fechaRegistro: formatDateForInput(patient.fechaRegistro),
                estaActivo: patient.estaActivo ?? true
            });
            setIsEstimatedDob(false);
        } else {
            // Default to today's local date for new patients
            setFormData(prev => ({ ...prev, fechaRegistro: getTodayLocalDate() }));
            setIsEstimatedDob(false);
        }
    }, [patient]);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        const val = type === 'checkbox' ? checked : value;

        let newFormData = { ...formData, [name]: val };

        if (name === 'fechaNacimiento') {
            setIsEstimatedDob(false);
            const computedAge = calculateAgeFromDate(val);
            newFormData.edad = computedAge !== null ? computedAge : '';
        } else if (name === 'edad') {
            setIsEstimatedDob(true);
            newFormData.fechaNacimiento = calculateDateFromAge(val, newFormData.fechaRegistro);
        } else if (name === 'fechaRegistro') {
            // Solo recalcular fechaNacimiento si provino de una edad aproximada ingresada manualmente
            if (isEstimatedDob && newFormData.edad) {
                newFormData.fechaNacimiento = calculateDateFromAge(newFormData.edad, val);
            }
        }

        setFormData(newFormData);
    };

    const [duplicates, setDuplicates] = useState(null);

    const handleSubmit = async (e, forceCreate = false) => {
        if (e) e.preventDefault();
        setLoading(true);
        setError(null);

        try {
            const payload = { ...formData };
            delete payload.edad;
            if (!payload.fechaNacimiento) payload.fechaNacimiento = null;

            // Check for duplicates only when creating new patient and not forcing creation
            if (!patient && !forceCreate) {
                const foundDuplicates = await checkDuplicates(payload);
                if (foundDuplicates && foundDuplicates.length > 0) {
                    setDuplicates(foundDuplicates);
                    setLoading(false);
                    return; // Stop here and show duplicates
                }
            }

            const finalPayload = { 
                ...payload,
                fechaRegistro: payload.fechaRegistro ? new Date(payload.fechaRegistro + 'T00:00:00Z').toISOString() : new Date().toISOString()
            };

            // Create or update patient
            if (patient) {
                await updatePatient(patient.id, finalPayload);
            } else {
                await createPatient(finalPayload);
            }

            // Refrescar datos de inmediato en segundo plano antes de cerrar el modal
            if (onSuccess) onSuccess();
            setShowSuccess(true);
            setTimeout(() => {
                onClose();
            }, 600);
        } catch (err) {
            console.error(err);
            setError(err.message);
        } finally {
            // Only stop loading if we didn't return early for duplicates
            if (!duplicates) setLoading(false);
        }
    };

    const handleUseExisting = async (existingPatient) => {
        try {
            // Check if we need to update the date to an older one
            if (formData.fechaRegistro && existingPatient.fechaRegistro) {
                const existingDateStr = formatDateForInput(existingPatient.fechaRegistro);

                // Compare YYYY-MM-DD strings to avoid timezone shift
                if (existingDateStr && formData.fechaRegistro < existingDateStr) {
                    // Construct update payload using existing patient data but with new date
                    const updatePayload = {
                        nombre: existingPatient.nombre,
                        apellidoPaterno: existingPatient.apellidoPaterno,
                        apellidoMaterno: existingPatient.apellidoMaterno,
                        telefono: existingPatient.telefono,
                        email: existingPatient.email,
                        direccion: existingPatient.direccion,
                        fechaNacimiento: existingPatient.fechaNacimiento || null,
                        ocupacion: existingPatient.ocupacion,
                        notas: existingPatient.notas,
                        fechaRegistro: new Date(formData.fechaRegistro + 'T00:00:00Z').toISOString(),
                        estaActivo: existingPatient.estaActivo
                    };

                    await updatePatient(existingPatient.id, updatePayload);

                    // Trigger success to refresh lists if needed
                    if (onSuccess) onSuccess();
                }
            }

            // Navigate to the existing patient's details
            if (onNavigate) {
                onNavigate('patient-details', { patientId: existingPatient.id });
            }
        } catch (e) {
            console.error("Error updating patient date on duplicate select", e);
        } finally {
            onClose();
        }
    };

    // Style for spacing inputs
    const colStyle = { padding: '5px' };

    if (duplicates) {
        const modalContent = (
            <div className="modal-overlay">
                <div className="modal-card" style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
                    <div className="modal-header">
                        <h3>Posibles Duplicados Encontrados</h3>
                        <button className="btn-close" onClick={() => setDuplicates(null)}>&times;</button>
                    </div>
                    <div className="modal-body" style={{ overflowY: 'auto', padding: '20px' }}>
                        <div style={{ marginBottom: '15px', padding: '10px', background: '#f0f9ff', borderRadius: '6px', border: '1px solid #bae6fd' }}>
                            <h4 style={{ margin: '0 0 5px 0', fontSize: '0.9rem', color: '#0369a1' }}>Datos que intenta registrar:</h4>
                            <p style={{ margin: 0, fontSize: '0.9rem' }}>
                                <strong>Nombre:</strong> {formatPatientName(formData)}<br />
                                <strong>Teléfono:</strong> {formData.telefono || 'N/A'}<br />
                                <strong>Dirección:</strong> {formData.direccion || 'N/A'}
                            </p>
                        </div>

                        <div className="alert alert-warning">
                            Se encontraron pacientes similares. ¿Desea usar alguno de estos o crear uno nuevo?
                        </div>
                        <table className="table" style={{ width: '100%' }}>
                            <thead>
                                <tr>
                                    <th>Nombre</th>
                                    <th>Teléfono</th>
                                    <th>Dirección</th>
                                    <th>Acción</th>
                                </tr>
                            </thead>
                            <tbody>
                                {duplicates.map(d => (
                                    <tr key={d.id}>
                                        <td>{formatPatientName(d)}</td>
                                        <td>{d.telefono}</td>
                                        <td>{d.direccion}</td>
                                        <td>
                                            <button
                                                type="button"
                                                className="btn-secondary"
                                                style={{ fontSize: '0.8rem', padding: '4px 8px' }}
                                                onClick={() => handleUseExisting(d)}
                                            >
                                                Usar este
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="modal-footer">
                        <button type="button" className="btn-secondary" onClick={() => setDuplicates(null)}>Regresar</button>
                        <button type="button" className="btn-primary" onClick={(e) => handleSubmit(e, true)}>
                            Crear como Nuevo (Ignorar duplicados)
                        </button>
                    </div>
                </div>
            </div>
        );

        return ReactDOM.createPortal(modalContent, document.body);
    }

    const mainModalContent = (
        <div className="modal-overlay">
            <div className="modal-card" style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
                <div className="modal-header">
                    <h3>{patient ? 'Editar Paciente' : 'Nuevo Paciente'}</h3>
                    <button className="btn-close" onClick={onClose}>&times;</button>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
                    <SuccessOverlay show={showSuccess} message={patient ? "Paciente Actualizado" : "Paciente Registrado"} />
                    <div className="modal-body" style={{ overflowY: 'auto', padding: '20px' }}>
                        {error && <div className="alert alert-danger">{error}</div>}

                        <div className="form-row">
                            <div className="form-group col" style={colStyle}>
                                <label>Nombre *</label>
                                <input
                                    type="text"
                                    name="nombre"
                                    className="form-input"
                                    value={formData.nombre}
                                    onChange={handleChange}
                                    required
                                    placeholder="Nombre(s)"
                                />
                            </div>
                            <div className="form-group col" style={colStyle}>
                                <label>Apellido Paterno</label>
                                <input
                                    type="text"
                                    name="apellidoPaterno"
                                    className="form-input"
                                    value={formData.apellidoPaterno}
                                    onChange={handleChange}
                                    placeholder="Apellido Paterno"
                                />
                            </div>
                        </div>

                        <div className="form-row" style={{ alignItems: 'end' }}>
                            <div className="form-group col" style={colStyle}>
                                <label>Apellido Materno</label>
                                <input
                                    type="text"
                                    name="apellidoMaterno"
                                    className="form-input"
                                    value={formData.apellidoMaterno}
                                    onChange={handleChange}
                                    placeholder="Apellido Materno"
                                />
                            </div>
                            <div className="form-group col" style={colStyle}>
                                <label>Fecha Nacimiento</label>
                                <input
                                    type="date"
                                    name="fechaNacimiento"
                                    className="form-input"
                                    value={formData.fechaNacimiento}
                                    onChange={handleChange}
                                />
                            </div>
                            <div className="form-group col" style={{ ...colStyle, flex: '0 0 80px' }}>
                                <label>Edad</label>
                                <input
                                    type="number"
                                    name="edad"
                                    className="form-input"
                                    value={formData.edad}
                                    onChange={handleChange}
                                    placeholder="Aprox"
                                />
                            </div>
                        </div>

                        <div className="form-row">
                            <div className="form-group col" style={{ ...colStyle, flex: 2 }}>
                                <label>Dirección</label>
                                <input
                                    type="text"
                                    name="direccion"
                                    className="form-input"
                                    value={formData.direccion}
                                    onChange={handleChange}
                                />
                            </div>
                            <div className="form-group col" style={{ ...colStyle, flex: 1 }}>
                                <label>Teléfono</label>
                                <input
                                    type="text"
                                    name="telefono"
                                    className="form-input"
                                    value={formData.telefono}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>

                        <div className="form-row">
                            <div className="form-group col" style={{ ...colStyle, flex: 1 }}>
                                <label>Ocupación</label>
                                <input
                                    type="text"
                                    name="ocupacion"
                                    className="form-input"
                                    value={formData.ocupacion}
                                    onChange={handleChange}
                                />
                            </div>
                            <div className="form-group col" style={{ ...colStyle, flex: 1 }}>
                                <label>Email</label>
                                <input
                                    type="email"
                                    name="email"
                                    className="form-input"
                                    value={formData.email}
                                    onChange={handleChange}
                                />
                            </div>
                            <div className="form-group col" style={{ ...colStyle, flex: 1 }}>
                                <label>Fecha Registro</label>
                                <input
                                    type="date"
                                    name="fechaRegistro"
                                    className="form-input"
                                    value={formData.fechaRegistro}
                                    onChange={handleChange}
                                />
                            </div>
                        </div>

                        <div className="form-group" style={colStyle}>
                            <label>Notas / Antecedentes</label>
                            <textarea
                                name="notas"
                                className="form-input"
                                value={formData.notas}
                                onChange={handleChange}
                                rows="3"
                            />
                        </div>

                        {patient && (
                            <div className="form-group checkbox-group" style={colStyle}>
                                <label>
                                    <input
                                        type="checkbox"
                                        name="estaActivo"
                                        checked={formData.estaActivo}
                                        onChange={handleChange}
                                    />
                                    Paciente Activo
                                </label>
                            </div>
                        )}
                    </div>

                    <div className="modal-footer">
                        <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
                        <button type="submit" className="btn-primary" disabled={loading}>
                            {loading ? 'Guardando...' : 'Guardar Paciente'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );

    return ReactDOM.createPortal(mainModalContent, document.body);
};

export default PatientForm;
