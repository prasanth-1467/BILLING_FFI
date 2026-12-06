import React, { useState, useMemo, useEffect } from 'react';
import { X, Download, FileSpreadsheet, Calendar, ArrowUpDown, Filter, ExternalLink } from 'lucide-react';
import { format, startOfMonth, endOfMonth, subMonths, startOfQuarter, endOfQuarter } from 'date-fns';
import { filterAndSortInvoices, buildInvoiceExportRows } from '../../utils/invoiceExport';

const PRESETS = [
    { id: 'all', label: 'All Time' },
    { id: 'this_month', label: 'This Month' },
    { id: 'last_month', label: 'Last Month' },
    { id: 'this_quarter', label: 'This Quarter' },
    { id: 'this_fy', label: 'This FY' },
    { id: 'custom', label: 'Custom' }
];

const getPresetDates = (presetId) => {
    const now = new Date();
    if (presetId === 'this_month') {
        return {
            startDate: format(startOfMonth(now), 'yyyy-MM-dd'),
            endDate: format(endOfMonth(now), 'yyyy-MM-dd')
        };
    }
    if (presetId === 'last_month') {
        const last = subMonths(now, 1);
        return {
            startDate: format(startOfMonth(last), 'yyyy-MM-dd'),
            endDate: format(endOfMonth(last), 'yyyy-MM-dd')
        };
    }
    if (presetId === 'this_quarter') {
        return {
            startDate: format(startOfQuarter(now), 'yyyy-MM-dd'),
            endDate: format(endOfQuarter(now), 'yyyy-MM-dd')
        };
    }
    if (presetId === 'this_fy') {
        const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
        return {
            startDate: `${fyStartYear}-04-01`,
            endDate: `${fyStartYear + 1}-03-31`
        };
    }
    return { startDate: '', endDate: '' };
};

const ExportInvoicesModal = ({
    isOpen,
    onClose,
    invoices = [],
    searchTerm = '',
    onExportDownload,
    onExportPreview
}) => {
    const [preset, setPreset] = useState('this_month');
    const [startDate, setStartDate] = useState(() => getPresetDates('this_month').startDate);
    const [endDate, setEndDate] = useState(() => getPresetDates('this_month').endDate);
    const [gstType, setGstType] = useState('all');
    const [paymentStatus, setPaymentStatus] = useState('all');
    const [sortBy, setSortBy] = useState('invoiceNumber');
    const [sortOrder, setSortOrder] = useState('asc');
    const [applySearch, setApplySearch] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    const handlePresetClick = (presetId) => {
        setPreset(presetId);
        if (presetId !== 'custom') {
            const dates = getPresetDates(presetId);
            setStartDate(dates.startDate);
            setEndDate(dates.endDate);
        }
    };

    const matchedInvoices = useMemo(() => {
        return filterAndSortInvoices(invoices, {
            startDate,
            endDate,
            gstType,
            paymentStatus,
            sortBy,
            sortOrder,
            searchTerm,
            applySearch
        });
    }, [invoices, startDate, endDate, gstType, paymentStatus, sortBy, sortOrder, searchTerm, applySearch]);

    const exportRows = useMemo(() => buildInvoiceExportRows(matchedInvoices), [matchedInvoices]);

    const totalAmount = useMemo(() => {
        return matchedInvoices.reduce((sum, inv) => sum + Number(inv.totalAmount ?? inv.total ?? 0), 0);
    }, [matchedInvoices]);

    if (!isOpen) return null;

    const buildFilename = (ext = 'xlsx') => {
        if (startDate && endDate) return `FFI_Invoices_${startDate}_to_${endDate}.${ext}`;
        if (startDate) return `FFI_Invoices_from_${startDate}.${ext}`;
        if (endDate) return `FFI_Invoices_until_${endDate}.${ext}`;
        return `FFI_Invoices_All_${format(new Date(), 'yyyy-MM-dd')}.${ext}`;
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-fadeIn"
            role="dialog"
            aria-modal="true"
            aria-labelledby="export-invoices-title"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="relative w-full max-w-xl bg-[#111726] [data-theme=light]:bg-white rounded-2xl border border-[#1F2B45] [data-theme=light]:border-[#E4E4E7] shadow-2xl p-6 overflow-hidden animate-slideDown max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="flex items-start justify-between pb-3 border-b border-[#1F2B45]/70 [data-theme=light]:border-[#E4E4E7] mb-5">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/30 flex items-center justify-center text-[#22C55E] shrink-0">
                            <FileSpreadsheet size={18} />
                        </div>
                        <div>
                            <h3
                                id="export-invoices-title"
                                className="text-base font-bold text-[#F8FAFC] [data-theme=light]:text-[#18181B]"
                            >
                                Export Invoices to Excel / CSV
                            </h3>
                            <p className="text-xs text-[#94A3B8] [data-theme=light]:text-[#71717A] mt-0.5">
                                Filter by period, GST category, and sort order. Multi-rate GST invoices split into individual slab rows automatically.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close dialog"
                        className="text-[#94A3B8] hover:text-[#F8FAFC] [data-theme=light]:hover:text-[#18181B] p-1.5 rounded-lg hover:bg-[#172033] [data-theme=light]:hover:bg-[#F4F4F5] transition-colors cursor-pointer"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* 1. Time Period Filter */}
                <div className="mb-5">
                    <label className="flex items-center gap-1.5 text-xs font-bold text-[#94A3B8] uppercase tracking-wider mb-2">
                        <Calendar size={13} className="text-[#FF7A18]" />
                        <span>Time Period</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-3">
                        {PRESETS.map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                onClick={() => handlePresetClick(p.id)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                                    preset === p.id
                                        ? 'bg-[#FF7A18] text-white border-[#FF7A18] shadow-xs'
                                        : 'bg-[#172033] [data-theme=light]:bg-[#F8FAFC] text-[#94A3B8] [data-theme=light]:text-[#52525B] border-[#1F2B45] [data-theme=light]:border-[#E4E4E7] hover:border-[#94A3B8]/50'
                                }`}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[11px] font-semibold text-[#94A3B8] mb-1">From Date</label>
                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => {
                                    setPreset('custom');
                                    setStartDate(e.target.value);
                                }}
                                className="w-full h-9 px-3 text-xs bg-[#172033] [data-theme=light]:bg-[#F8FAFC] border border-[#1F2B45] [data-theme=light]:border-[#E4E4E7] rounded-xl text-[#F8FAFC] [data-theme=light]:text-[#18181B] focus:border-[#FF7A18] outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-[11px] font-semibold text-[#94A3B8] mb-1">To Date</label>
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => {
                                    setPreset('custom');
                                    setEndDate(e.target.value);
                                }}
                                className="w-full h-9 px-3 text-xs bg-[#172033] [data-theme=light]:bg-[#F8FAFC] border border-[#1F2B45] [data-theme=light]:border-[#E4E4E7] rounded-xl text-[#F8FAFC] [data-theme=light]:text-[#18181B] focus:border-[#FF7A18] outline-none"
                            />
                        </div>
                    </div>
                </div>

                {/* 2. Additional Filters & Sorting */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                    <div>
                        <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                            <Filter size={12} className="text-[#FF7A18]" />
                            <span>GST Category</span>
                        </label>
                        <select
                            value={gstType}
                            onChange={(e) => setGstType(e.target.value)}
                            className="w-full h-9 px-3 text-xs font-semibold bg-[#172033] [data-theme=light]:bg-[#F8FAFC] border border-[#1F2B45] [data-theme=light]:border-[#E4E4E7] rounded-xl text-[#F8FAFC] [data-theme=light]:text-[#18181B] focus:border-[#FF7A18] outline-none cursor-pointer"
                        >
                            <option value="all">All Customers (B2B + B2C)</option>
                            <option value="b2b">B2B Only (Registered GSTIN)</option>
                            <option value="b2c">B2C / URD Only (Unregistered)</option>
                        </select>
                    </div>

                    <div>
                        <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                            <Filter size={12} className="text-[#FF7A18]" />
                            <span>Payment Status</span>
                        </label>
                        <select
                            value={paymentStatus}
                            onChange={(e) => setPaymentStatus(e.target.value)}
                            className="w-full h-9 px-3 text-xs font-semibold bg-[#172033] [data-theme=light]:bg-[#F8FAFC] border border-[#1F2B45] [data-theme=light]:border-[#E4E4E7] rounded-xl text-[#F8FAFC] [data-theme=light]:text-[#18181B] focus:border-[#FF7A18] outline-none cursor-pointer"
                        >
                            <option value="all">All Statuses</option>
                            <option value="paid">Paid Only</option>
                            <option value="unpaid">Unpaid / Pending</option>
                            <option value="overdue">Overdue Only</option>
                        </select>
                    </div>

                    <div>
                        <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                            <ArrowUpDown size={12} className="text-[#FF7A18]" />
                            <span>Sort By</span>
                        </label>
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            className="w-full h-9 px-3 text-xs font-semibold bg-[#172033] [data-theme=light]:bg-[#F8FAFC] border border-[#1F2B45] [data-theme=light]:border-[#E4E4E7] rounded-xl text-[#F8FAFC] [data-theme=light]:text-[#18181B] focus:border-[#FF7A18] outline-none cursor-pointer"
                        >
                            <option value="invoiceNumber">Invoice Number</option>
                            <option value="date">Invoice Date</option>
                            <option value="totalAmount">Total Amount</option>
                            <option value="customerName">Customer Name</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-bold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                            Sort Order
                        </label>
                        <select
                            value={sortOrder}
                            onChange={(e) => setSortOrder(e.target.value)}
                            className="w-full h-9 px-3 text-xs font-semibold bg-[#172033] [data-theme=light]:bg-[#F8FAFC] border border-[#1F2B45] [data-theme=light]:border-[#E4E4E7] rounded-xl text-[#F8FAFC] [data-theme=light]:text-[#18181B] focus:border-[#FF7A18] outline-none cursor-pointer"
                        >
                            <option value="asc">Ascending (A–Z / Oldest / Lowest)</option>
                            <option value="desc">Descending (Z–A / Newest / Highest)</option>
                        </select>
                    </div>
                </div>

                {/* Optional active search checkbox */}
                {searchTerm && (
                    <label className="flex items-center gap-2 text-xs text-[#94A3B8] mb-4 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={applySearch}
                            onChange={(e) => setApplySearch(e.target.checked)}
                            className="w-4 h-4 rounded border-[#1F2B45] text-[#FF7A18] focus:ring-[#FF7A18] bg-[#172033] cursor-pointer"
                        />
                        <span>Also filter by current search: <strong className="text-[#F8FAFC] [data-theme=light]:text-[#18181B]">"{searchTerm}"</strong></span>
                    </label>
                )}

                {/* Live Summary Banner */}
                <div className="bg-[#172033]/70 [data-theme=light]:bg-[#F8FAFC] border border-[#1F2B45] [data-theme=light]:border-[#E4E4E7] rounded-xl p-3.5 mb-5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                        <span className="text-[#94A3B8]">Matched: </span>
                        <strong className="text-[#F8FAFC] [data-theme=light]:text-[#18181B]">{matchedInvoices.length} invoices</strong>
                        {exportRows.length !== matchedInvoices.length && (
                            <span className="text-[#FF7A18] font-semibold ml-1.5">
                                ({exportRows.length} GST slab rows)
                            </span>
                        )}
                    </div>
                    <div>
                        <span className="text-[#94A3B8]">Total Value: </span>
                        <strong className="text-[#22C55E] font-mono">
                            ₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </strong>
                    </div>
                </div>

                {/* Footer Actions */}
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 border-t border-[#1F2B45]/70 [data-theme=light]:border-[#E4E4E7]">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 text-xs font-bold rounded-xl text-[#94A3B8] [data-theme=light]:text-[#71717A] hover:text-[#F8FAFC] [data-theme=light]:hover:text-[#18181B] bg-[#172033] [data-theme=light]:bg-[#F4F4F5] border border-[#1F2B45] [data-theme=light]:border-[#E4E4E7] transition-colors cursor-pointer"
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        disabled={exportRows.length === 0}
                        onClick={() => onExportPreview(exportRows, buildFilename('csv'))}
                        className="px-4 py-2 text-xs font-bold rounded-xl text-[#F8FAFC] [data-theme=light]:text-[#18181B] bg-[#172033] [data-theme=light]:bg-[#F4F4F5] border border-[#1F2B45] [data-theme=light]:border-[#E4E4E7] hover:border-[#FF7A18] transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        <ExternalLink size={14} />
                        <span>Preview & Copy</span>
                    </button>

                    <button
                        type="button"
                        disabled={exportRows.length === 0}
                        onClick={() => onExportDownload(exportRows, buildFilename('xlsx'))}
                        className="px-5 py-2 text-xs font-bold rounded-xl text-white bg-[#22C55E] hover:bg-[#16A34A] shadow-md shadow-[#22C55E]/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        <Download size={14} />
                        <span>Download Excel (.xlsx)</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ExportInvoicesModal;
