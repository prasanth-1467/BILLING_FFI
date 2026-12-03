import React, { useEffect } from 'react';
import { X, UserPlus, User, Phone, Building2, MapPin, Loader2, ArrowRight } from 'lucide-react';

/**
 * SaveCustomerModal
 *
 * Contextual confirmation modal shown during Quotation or Invoice creation
 * when a manually entered customer has a valid GSTIN or Phone number and is
 * not yet in the customer database.
 */
const SaveCustomerModal = ({
    isOpen,
    onClose,
    onSaveAndContinue,
    onSkipAndContinue,
    customerData = {},
    documentLabel = 'Document',
    loading = false
}) => {
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && !loading) {
                onClose();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, loading, onClose]);

    if (!isOpen) return null;

    const cleanGst = (customerData.gstNumber || '').trim();
    const displayGst = cleanGst && cleanGst.toUpperCase() !== 'URD' ? cleanGst.toUpperCase() : null;
    const displayPhone = (customerData.phone || '').trim() || null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-fadeIn"
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-customer-title"
            onClick={(e) => {
                if (e.target === e.currentTarget && !loading) onClose();
            }}
        >
            <div className="relative w-full max-w-md bg-[#111726] [data-theme=light]:bg-white rounded-2xl border border-[#1F2B45] [data-theme=light]:border-[#E4E4E7] shadow-2xl p-6 overflow-hidden animate-slideDown">
                {/* Header */}
                <div className="flex items-start justify-between pb-3 border-b border-[#1F2B45]/70 [data-theme=light]:border-[#E4E4E7] mb-4">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-[#FF7A18]/15 border border-[#FF7A18]/30 flex items-center justify-center text-[#FF7A18] shrink-0">
                            <UserPlus size={18} />
                        </div>
                        <div>
                            <h3
                                id="save-customer-title"
                                className="text-base font-bold text-[#F8FAFC] [data-theme=light]:text-[#18181B]"
                            >
                                Save Customer to Database?
                            </h3>
                            <p className="text-xs text-[#94A3B8] [data-theme=light]:text-[#71717A] mt-0.5">
                                New customer detected while creating this {documentLabel.toLowerCase()}.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        aria-label="Close dialog"
                        className="text-[#94A3B8] hover:text-[#F8FAFC] [data-theme=light]:hover:text-[#18181B] p-1.5 rounded-lg hover:bg-[#172033] [data-theme=light]:hover:bg-[#F4F4F5] transition-colors cursor-pointer disabled:opacity-50"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Customer Summary Card */}
                <div className="bg-[#172033]/70 [data-theme=light]:bg-[#F8F8FA] border border-[#1F2B45] [data-theme=light]:border-[#E4E4E7] rounded-xl p-4 mb-5 space-y-2.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#F8FAFC] [data-theme=light]:text-[#18181B]">
                        <User size={15} className="text-[#FF7A18] shrink-0" />
                        <span>{customerData.name || 'Unnamed Customer'}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {displayPhone && (
                            <div className="flex items-center gap-1.5 text-[#94A3B8] [data-theme=light]:text-[#52525B]">
                                <Phone size={13} className="text-[#22C55E] shrink-0" />
                                <span className="font-mono font-semibold text-[#F8FAFC] [data-theme=light]:text-[#18181B]">
                                    {displayPhone}
                                </span>
                            </div>
                        )}
                        {displayGst && (
                            <div className="flex items-center gap-1.5 text-[#94A3B8] [data-theme=light]:text-[#52525B]">
                                <Building2 size={13} className="text-[#38BDF8] shrink-0" />
                                <span className="font-mono font-semibold text-[#F8FAFC] [data-theme=light]:text-[#18181B]">
                                    {displayGst}
                                </span>
                            </div>
                        )}
                    </div>

                    {(customerData.address || customerData.state) && (
                        <div className="flex items-start gap-1.5 text-xs text-[#94A3B8] [data-theme=light]:text-[#71717A] pt-1 border-t border-[#1F2B45]/60 [data-theme=light]:border-[#E4E4E7]">
                            <MapPin size={13} className="text-[#94A3B8] shrink-0 mt-0.5" />
                            <span className="leading-relaxed">
                                {[customerData.address, customerData.state].filter(Boolean).join(', ')}
                            </span>
                        </div>
                    )}
                </div>

                <p className="text-[11px] text-[#94A3B8] [data-theme=light]:text-[#71717A] mb-5 leading-relaxed">
                    Saving this customer allows you to select them from the dropdown in future quotations and invoices without re-entering their details.
                </p>

                {/* Modal Actions */}
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 border-t border-[#1F2B45]/70 [data-theme=light]:border-[#E4E4E7]">
                    <button
                        type="button"
                        onClick={onSkipAndContinue}
                        disabled={loading}
                        className="px-4 py-2 text-xs font-bold rounded-xl text-[#94A3B8] [data-theme=light]:text-[#71717A] hover:text-[#F8FAFC] [data-theme=light]:hover:text-[#18181B] bg-[#172033] [data-theme=light]:bg-[#F4F4F5] border border-[#1F2B45] [data-theme=light]:border-[#E4E4E7] transition-colors cursor-pointer disabled:opacity-50"
                    >
                        Skip (One-Time Only)
                    </button>

                    <button
                        type="button"
                        onClick={onSaveAndContinue}
                        disabled={loading}
                        className="btn btn-primary px-5 py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-2 shadow-md shadow-[#FF7A18]/25 cursor-pointer disabled:opacity-60"
                    >
                        {loading ? (
                            <>
                                <Loader2 size={15} className="animate-spin" />
                                <span>Saving Customer...</span>
                            </>
                        ) : (
                            <>
                                <UserPlus size={15} />
                                <span>Save & Continue</span>
                                <ArrowRight size={14} />
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default SaveCustomerModal;
