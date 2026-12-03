/**
 * Normalizes a phone number by keeping only digits (and last 10 digits if >= 10).
 */
export const normalizePhone = (phone) => {
    const digits = String(phone || '').replace(/\D/g, '');
    return digits.length >= 10 ? digits.slice(-10) : digits;
};

/**
 * Normalizes a GSTIN by trimming and uppercasing; returns '' for empty or 'URD'.
 */
export const normalizeGst = (gst) => {
    const clean = String(gst || '').trim().toUpperCase();
    return clean === 'URD' ? '' : clean;
};

/**
 * Determines whether a manual customer qualifies to be prompted for saving
 * to the Customer Database:
 * 1. Must have a valid GSTIN (not empty, not 'URD') OR a contact/phone number.
 * 2. Must NOT already exist in the customers list by matching GSTIN or Phone.
 */
export const shouldPromptSaveCustomer = (manualCustomer, existingCustomers = []) => {
    if (!manualCustomer) return false;

    const cleanPhone = normalizePhone(manualCustomer.phone);
    const cleanGst = normalizeGst(manualCustomer.gstNumber);

    // Must have at least one unique identifier (GSTIN or Contact Number)
    if (!cleanPhone && !cleanGst) {
        return false;
    }

    // Check if already in existing customers list
    const alreadyExists = existingCustomers.some((c) => {
        const cPhone = normalizePhone(c.phone);
        const cGst = normalizeGst(c.gstNumber);
        const phoneMatch = cleanPhone && cPhone && cleanPhone === cPhone;
        const gstMatch = cleanGst && cGst && cleanGst === cGst;
        return phoneMatch || gstMatch;
    });

    return !alreadyExists;
};
