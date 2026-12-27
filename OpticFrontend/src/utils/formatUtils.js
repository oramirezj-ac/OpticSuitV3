/**
 * Format a phone number string into a more readable format based on Mexican conventions.
 * 
 * Rules:
 * - Cleans non-numeric characters.
 * - If length is not 10, returns original value.
 * - CDMX (55), GDL (33), MTY (81): Format as (XX) XX XX XX XX
 * - Rest of country: Format as (XXX) X XX XX XX (e.g., (352) 5 01 00 46)
 * 
 * @param {string|number} phoneNumber 
 * @returns {string} Formatted phone number
 */
export const formatPhoneNumber = (phoneNumber) => {
    if (!phoneNumber) return '';

    // Clean non-numeric chars
    const cleaned = String(phoneNumber).replace(/\D/g, '');

    // Check if valid Mexican mobile/landline length (10 digits)
    if (cleaned.length !== 10) {
        return phoneNumber; // Return original if not standard length
    }

    // Check for 2-digit area codes (CDMX: 55, GDL: 33, MTY: 81)
    const twoDigitAreas = ['33', '55', '81'];
    const prefix2 = cleaned.substring(0, 2);

    if (twoDigitAreas.includes(prefix2)) {
        // Format: (XX) XX XX XX XX
        // e.g. 3334121212 -> (33) 34 12 12 12
        return `(${prefix2}) ${cleaned.substring(2, 4)} ${cleaned.substring(4, 6)} ${cleaned.substring(6, 8)} ${cleaned.substring(8, 10)}`;
    } else {
        // Format: (XXX) X XX XX XX 
        // e.g. 3525010046 -> (352) 5 01 00 46
        const prefix3 = cleaned.substring(0, 3);
        return `(${prefix3}) ${cleaned.substring(3, 4)} ${cleaned.substring(4, 6)} ${cleaned.substring(6, 8)} ${cleaned.substring(8, 10)}`;
    }
};

/**
 * Format a currency value to string with $ symbol and NO decimals by default (integer).
 * e.g. 1200 -> "$ 1,200"
 * 
 * @param {number|string} amount 
 * @param {boolean} withDecimals - If true, forces 2 decimal places. Default false.
 * @returns {string} 
 */
export const formatCurrency = (amount, withDecimals = false) => {
    let num = parseFloat(amount);
    if (isNaN(num)) return '$ 0';

    // Redondear según la precisión deseada para limpiar residuos flotantes (-0.4 -> 0)
    const factor = withDecimals ? 100 : 1;
    let rounded = Math.round(num * factor) / factor;

    // JavaScript mantiene el bit de signo en operaciones que resultan en cero (-0)
    // Convertir estrictamente a 0 positivo para que Intl.NumberFormat no ponga un signo menos
    if (rounded === 0) {
        rounded = 0;
    }

    return new Intl.NumberFormat('es-MX', {
        style: 'currency',
        currency: 'MXN',
        minimumFractionDigits: withDecimals ? 2 : 0,
        maximumFractionDigits: withDecimals ? 2 : 0
    }).format(rounded);
};

/**
 * Format a folio for display by stripping the trailing 'D' or '-Dn' if present,
 * as well as single-letter duplicate prefixes like 'D-' or 'A-', to hide duplicate
 * markers from the UI and only show the clean folio.
 * 
 * @param {string} folio 
 * @returns {string} Formatted folio
 */
export const formatFolioDisplay = (folio) => {
    if (!folio) return '';
    let displayFolio = String(folio).trim();

    // 1. Keep standard system folios (VM-xxxx, MED-xxxx, CL-xxxx) intact
    if (/^(VM|MED|CL)-\d+/i.test(displayFolio)) {
        return displayFolio.toUpperCase();
    }

    // 2. If it contains a 4-digit folio number (e.g., D-0660, 0660-D1, A-0660, 0660)
    // Extract the clean 4-digit number part
    const match = displayFolio.match(/\d{4}/);
    if (match) {
        return match[0];
    }

    // 3. Fallback: Strip trailing duplicate markers
    return displayFolio.replace(/-?D\d*$/i, '');
};

/**
 * Format a patient's full name consistently across the application
 * (nombre + apellidoPaterno + apellidoMaterno), ignoring null/empty values
 * and collapsing extra spaces.
 *
 * @param {Object|string|null|undefined} patient - Patient object or preformatted name string
 * @param {string} [fallback=''] - Fallback text when no name parts are available
 * @returns {string} Clean full name or fallback
 */
export const formatPatientName = (patient, fallback = '') => {
    if (!patient) return fallback;
    if (typeof patient === 'string') return patient.trim() || fallback;

    const fullName = [
        patient.nombre,
        patient.apellidoPaterno,
        patient.apellidoMaterno
    ]
        .map((part) => (part ? String(part).trim() : ''))
        .filter(Boolean)
        .join(' ');

    if (fullName) return fullName;

    return (patient.nombreCompleto ? String(patient.nombreCompleto).trim() : '') || fallback;
};

/**
 * Build a unified list of concept items to display for a sale note.
 * Handles sales with populated `detalles`, sales where `detalles` is empty
 * (e.g. counter sales or migrated records stored in `observacionesGenerales`),
 * and details whose `descripcionManual` is missing.
 *
 * @param {Object|null|undefined} sale
 * @returns {{ items: Array<{ descripcion: string, precio: number }>, extraObservations: string }}
 */
export const getSaleDisplayItems = (sale) => {
    if (!sale) return { items: [], extraObservations: '' };

    const obs = sale.observacionesGenerales ? String(sale.observacionesGenerales).trim() : '';
    const detalles = Array.isArray(sale.detalles) ? sale.detalles : [];

    if (detalles.length > 0) {
        const items = detalles.map((d) => {
            const desc = d.descripcionManual ? String(d.descripcionManual).trim() : '';
            const hasDetailPrice =
                d.precioAplicado !== null &&
                d.precioAplicado !== undefined &&
                Number(d.precioAplicado) !== 0;

            const price = hasDetailPrice
                ? d.precioAplicado
                : (detalles.length === 1 ? (sale.totalVenta ?? 0) : (d.precioAplicado ?? 0));

            return {
                descripcion: desc || (detalles.length === 1 && obs ? obs : 'Concepto sin descripción'),
                precio: price
            };
        });

        const alreadyShown = items.some(
            (item) => obs && item.descripcion.toLowerCase() === obs.toLowerCase()
        );

        return {
            items,
            extraObservations: obs && !alreadyShown ? obs : ''
        };
    }

    if (obs) {
        return {
            items: [{ descripcion: obs, precio: sale.totalVenta ?? 0 }],
            extraObservations: ''
        };
    }

    return { items: [], extraObservations: '' };
};
