import { format, isPast, startOfDay } from 'date-fns';

export const EXPORT_HEADERS = [
    "Invoice Date",
    "Invoice Number",
    "Customer Billing Name",
    "Customer Billing GSTIN",
    "State Place of Supply",
    "GST %",
    "Taxable Amount",
    "CGST 2.5%",
    "SGST 2.5%",
    "CGST 9%",
    "SGST 9%",
    "IGST 5%",
    "IGST 18%",
    "Other CGST",
    "Other SGST",
    "Other IGST",
    "Slab Total",
    "Invoice Total"
];

/**
 * Resolves customer GSTIN, State, and Place of Supply code (33 for Tamil Nadu),
 * supporting both linked Customer documents and manual customer fields.
 */
function resolveCustomerTaxMeta(inv) {
    const rawGst = (inv.customerId?.gstNumber || inv.customerGSTIN || "").trim();
    const cleanGst = rawGst.toUpperCase();
    const hasValidGst = cleanGst && cleanGst !== "URD" && cleanGst !== "URP";

    let stateSupply = "-";
    if (hasValidGst && cleanGst.length >= 2 && !isNaN(cleanGst.substring(0, 2))) {
        stateSupply = cleanGst.substring(0, 2);
    } else {
        const rawStateStr = (inv.customerId?.state || inv.customerState || "").trim();
        const normalizedState = rawStateStr.toLowerCase().replace(/\s+/g, "");
        if (normalizedState === "tamilnadu" || normalizedState === "tn") {
            stateSupply = "33";
        } else if (rawStateStr) {
            stateSupply = rawStateStr;
        }
    }

    return {
        customerGSTIN: rawGst || "URD",
        hasValidGst,
        stateSupply,
        isIntraState: stateSupply === "33"
    };
}

/**
 * Filters and sorts invoices according to ExportInvoicesModal criteria.
 */
export function filterAndSortInvoices(invoices = [], options = {}) {
    const {
        startDate = '',
        endDate = '',
        gstType = 'all',          // 'all' | 'b2b' | 'b2c'
        paymentStatus = 'all',    // 'all' | 'paid' | 'unpaid' | 'overdue'
        sortBy = 'invoiceNumber', // 'invoiceNumber' | 'date' | 'totalAmount' | 'customerName'
        sortOrder = 'asc',        // 'asc' | 'desc'
        searchTerm = '',
        applySearch = false
    } = options;

    const startBound = startDate ? new Date(`${startDate}T00:00:00`) : null;
    const endBound = endDate ? new Date(`${endDate}T23:59:59.999`) : null;
    const searchLower = applySearch && searchTerm ? searchTerm.trim().toLowerCase() : '';

    const filtered = invoices.filter((inv) => {
        // 1. Date range filter
        if (startBound || endBound) {
            if (!inv.date) return false;
            const invDate = new Date(inv.date);
            if (isNaN(invDate.getTime())) return false;
            if (startBound && invDate < startBound) return false;
            if (endBound && invDate > endBound) return false;
        }

        // 2. GST Type (B2B vs B2C)
        if (gstType !== 'all') {
            const { hasValidGst } = resolveCustomerTaxMeta(inv);
            if (gstType === 'b2b' && !hasValidGst) return false;
            if (gstType === 'b2c' && hasValidGst) return false;
        }

        // 3. Payment Status
        if (paymentStatus !== 'all') {
            const bal = inv.balance != null ? Number(inv.balance) : Math.max(0, Number(inv.totalAmount || inv.total || 0) - Number(inv.paidAmount || 0));
            const isPaid = bal <= 0;
            const isOverdue = !isPaid && inv.dueDate && isPast(startOfDay(new Date(inv.dueDate)));

            if (paymentStatus === 'paid' && !isPaid) return false;
            if (paymentStatus === 'unpaid' && isPaid) return false;
            if (paymentStatus === 'overdue' && !isOverdue) return false;
        }

        // 4. Optional active search filter
        if (searchLower) {
            const num = String(inv.invoiceNumber || '').toLowerCase();
            const name = String(inv.customerName || inv.customerId?.name || '').toLowerCase();
            if (!num.includes(searchLower) && !name.includes(searchLower)) return false;
        }

        return true;
    });

    // Sort
    const dir = sortOrder === 'desc' ? -1 : 1;
    return [...filtered].sort((a, b) => {
        if (sortBy === 'date') {
            const da = a.date ? new Date(a.date).getTime() : 0;
            const db = b.date ? new Date(b.date).getTime() : 0;
            return (da - db) * dir;
        }
        if (sortBy === 'totalAmount') {
            const ta = Number(a.totalAmount ?? a.total ?? 0);
            const tb = Number(b.totalAmount ?? b.total ?? 0);
            return (ta - tb) * dir;
        }
        if (sortBy === 'customerName') {
            const na = String(a.customerName || a.customerId?.name || '');
            const nb = String(b.customerName || b.customerId?.name || '');
            return na.localeCompare(nb, undefined, { sensitivity: 'base' }) * dir;
        }
        // Default: invoiceNumber (numeric-aware)
        return String(a.invoiceNumber || '').localeCompare(String(b.invoiceNumber || ''), undefined, {
            numeric: true,
            sensitivity: 'base'
        }) * dir;
    });
}

/**
 * Generates export rows from invoices.
 * When an invoice contains items across multiple GST % slabs (e.g. 5% and 18%),
 * each GST slab is emitted as its own row with the summed taxable amount before tax
 * for that slab, its corresponding CGST/SGST/IGST columns, and that slab's total.
 */
export function buildInvoiceExportRows(invoices = []) {
    const rows = [];

    invoices.forEach((inv) => {
        const formattedDate = inv.date ? format(new Date(inv.date), 'dd-MM-yyyy') : '';
        const customerName = inv.customerName || inv.customerId?.name || "-";
        const { customerGSTIN, stateSupply, isIntraState } = resolveCustomerTaxMeta(inv);
        const items = inv.items || [];
        const discountPercent = Number(inv.discountPercent || 0);

        if (items.length === 0) {
            const taxable = Number(inv.taxableAmount || 0);
            const total = Number(inv.totalAmount ?? inv.total ?? 0);
            rows.push([
                formattedDate,
                inv.invoiceNumber || "-",
                customerName,
                customerGSTIN,
                stateSupply,
                "0%",
                taxable.toFixed(2),
                "0.00", "0.00", "0.00", "0.00", "0.00", "0.00", "0.00", "0.00", "0.00",
                total.toFixed(2),
                total.toFixed(2)
            ]);
            return;
        }

        // Group items by GST rate slab (e.g. 0, 5, 12, 18, 28)
        const slabMap = new Map();
        items.forEach((item) => {
            const qty = Number(item.qty || 0);
            const rate = Number(item.rate || 0);
            const itemAmount = qty * rate;
            const itemTaxable = itemAmount - (itemAmount * discountPercent / 100);
            const gstRate = Number(item.gstRate || 0);

            if (!slabMap.has(gstRate)) {
                slabMap.set(gstRate, 0);
            }
            slabMap.set(gstRate, slabMap.get(gstRate) + itemTaxable);
        });

        // Sort slabs in ascending GST % order (e.g. 5% before 18%)
        const sortedSlabs = Array.from(slabMap.entries()).sort((a, b) => a[0] - b[0]);
        const invoiceGrandTotal = Number(inv.totalAmount ?? inv.total ?? 0);

        sortedSlabs.forEach(([gstRate, slabTaxable], slabIndex) => {
            const taxAmount = (slabTaxable * gstRate) / 100;

            let cgst2_5 = 0;
            let sgst2_5 = 0;
            let cgst9 = 0;
            let sgst9 = 0;
            let igst5 = 0;
            let igst18 = 0;
            let otherCgst = 0;
            let otherSgst = 0;
            let otherIgst = 0;

            if (isIntraState) {
                const halfTax = taxAmount / 2;
                if (gstRate === 5) {
                    cgst2_5 = halfTax;
                    sgst2_5 = halfTax;
                } else if (gstRate === 18) {
                    cgst9 = halfTax;
                    sgst9 = halfTax;
                } else if (gstRate > 0) {
                    otherCgst = halfTax;
                    otherSgst = halfTax;
                }
            } else {
                if (gstRate === 5) {
                    igst5 = taxAmount;
                } else if (gstRate === 18) {
                    igst18 = taxAmount;
                } else if (gstRate > 0) {
                    otherIgst = taxAmount;
                }
            }

            const slabTotal = slabTaxable + taxAmount;
            // Show full invoice grand total only on the first slab row so summing the column in Excel stays accurate
            const invoiceTotalCell = slabIndex === 0 ? invoiceGrandTotal.toFixed(2) : "";

            rows.push([
                formattedDate,
                inv.invoiceNumber || "-",
                customerName,
                customerGSTIN,
                stateSupply,
                `${gstRate}%`,
                slabTaxable.toFixed(2),
                cgst2_5 > 0 ? cgst2_5.toFixed(2) : "0.00",
                sgst2_5 > 0 ? sgst2_5.toFixed(2) : "0.00",
                cgst9 > 0 ? cgst9.toFixed(2) : "0.00",
                sgst9 > 0 ? sgst9.toFixed(2) : "0.00",
                igst5 > 0 ? igst5.toFixed(2) : "0.00",
                igst18 > 0 ? igst18.toFixed(2) : "0.00",
                otherCgst > 0 ? otherCgst.toFixed(2) : "0.00",
                otherSgst > 0 ? otherSgst.toFixed(2) : "0.00",
                otherIgst > 0 ? otherIgst.toFixed(2) : "0.00",
                slabTotal.toFixed(2),
                invoiceTotalCell
            ]);
        });
    });

    return rows;
}

/**
 * Generates CSV and TSV strings from export rows.
 */
export function serializeExportRows(rows) {
    const csvContent = [
        EXPORT_HEADERS.join(","),
        ...rows.map((row) =>
            row.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(",")
        )
    ].join("\n");

    const tsvContent = [
        EXPORT_HEADERS.join("\t"),
        ...rows.map((row) => row.join("\t"))
    ].join("\n");

    return { csvContent, tsvContent };
}

/**
 * Triggers a direct browser CSV download.
 */
export function downloadCsvFile(csvContent, filename) {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

/**
 * Generates and downloads a styled native .xlsx Excel workbook using ExcelJS
 * with auto-fitted columns, number formatting, frozen header, and per-invoice grouping.
 */
export async function downloadExcelFile(rows, filename = 'FFI_Invoices.xlsx') {
    const ExcelJSModule = await import('exceljs');
    const ExcelJS = ExcelJSModule.default || ExcelJSModule;
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Fine Flow Irrigation Billing';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('GST Invoices', {
        views: [{ state: 'frozen', ySplit: 1 }]
    });

    // 1. Add styled header row
    const headerRow = sheet.addRow(EXPORT_HEADERS);
    headerRow.height = 26;
    headerRow.eachCell((cell, colNumber) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
        cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF0F172A' }
        };
        cell.alignment = {
            vertical: 'middle',
            horizontal: colNumber === 6 ? 'center' : colNumber >= 7 ? 'right' : 'left'
        };
        cell.border = {
            top: { style: 'thin', color: { argb: 'FF1E293B' } },
            bottom: { style: 'medium', color: { argb: 'FFFF7A18' } },
            left: { style: 'thin', color: { argb: 'FF1E293B' } },
            right: { style: 'thin', color: { argb: 'FF1E293B' } }
        };
    });

    // Enable Excel auto-filter on header row
    sheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: EXPORT_HEADERS.length }
    };

    // Track max character length per column for auto-fit
    const colWidths = EXPORT_HEADERS.map((h) => h.length + 4);
    colWidths[0] = Math.max(colWidths[0], 14); // Ensure Invoice Date never shows ########

    // 2. Add data rows with per-invoice alternating shading
    let invoiceGroupIndex = -1;
    let lastInvoiceNumber = null;

    rows.forEach((rawRow) => {
        const invNum = rawRow[1];
        const isContinuation = invNum === lastInvoiceNumber;
        if (!isContinuation) {
            invoiceGroupIndex += 1;
            lastInvoiceNumber = invNum;
        }

        const excelRowValues = rawRow.map((val, idx) => {
            if (isContinuation && idx === 1) {
                return `↳ ${val}`;
            }
            if (idx >= 6) {
                if (val === '' || val === null || val === undefined) return null;
                const num = Number(val);
                return Number.isNaN(num) ? val : num;
            }
            return val;
        });

        const row = sheet.addRow(excelRowValues);
        row.height = 21;
        const bgArgb = invoiceGroupIndex % 2 === 1 ? 'FFF1F5F9' : 'FFFFFFFF';

        row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
            const idx = colNumber - 1;

            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: bgArgb }
            };
            cell.border = {
                top: { style: 'thin', color: { argb: isContinuation ? 'FFE2E8F0' : 'FFCBD5E1' } },
                bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
                right: { style: 'thin', color: { argb: 'FFE2E8F0' } }
            };

            if (idx <= 4) {
                cell.alignment = { vertical: 'middle', horizontal: 'left' };
                if (isContinuation) {
                    cell.font = { size: 10, color: { argb: 'FF64748B' }, italic: idx === 1 };
                } else if (idx === 1) {
                    cell.font = { size: 10, bold: true, color: { argb: 'FF1D4ED8' } };
                } else {
                    cell.font = { size: 10, color: { argb: 'FF0F172A' } };
                }
            } else if (idx === 5) {
                cell.alignment = { vertical: 'middle', horizontal: 'center' };
                cell.font = { size: 10, bold: true, color: { argb: 'FF0F172A' } };
            } else {
                cell.alignment = { vertical: 'middle', horizontal: 'right' };
                cell.numFmt = '#,##0.00';
                cell.font = {
                    size: 10,
                    bold: idx === 17,
                    color: { argb: 'FF0F172A' }
                };
            }

            const strLen = cell.value !== null && cell.value !== undefined
                ? (typeof cell.value === 'number' ? cell.value.toFixed(2).length + 3 : String(cell.value).length + 3)
                : 0;
            if (strLen > colWidths[idx]) {
                colWidths[idx] = Math.min(strLen, 42);
            }
        });
    });

    // 3. Add Grand Totals row with native Excel SUM formulas
    if (rows.length > 0) {
        const firstDataRow = 2;
        const lastDataRow = rows.length + 1;
        const totalRowValues = EXPORT_HEADERS.map((_, idx) => {
            if (idx === 0) return 'TOTAL';
            if (idx >= 6) {
                const colLetter = sheet.getColumn(idx + 1).letter;
                return { formula: `SUM(${colLetter}${firstDataRow}:${colLetter}${lastDataRow})` };
            }
            return '';
        });

        const totalRow = sheet.addRow(totalRowValues);
        totalRow.height = 24;
        totalRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
            const idx = colNumber - 1;
            cell.font = { bold: true, size: 11, color: { argb: 'FF0F172A' } };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFE2E8F0' }
            };
            cell.border = {
                top: { style: 'medium', color: { argb: 'FF64748B' } },
                bottom: { style: 'double', color: { argb: 'FF0F172A' } },
                left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
                right: { style: 'thin', color: { argb: 'FFCBD5E1' } }
            };
            if (idx >= 6) {
                cell.alignment = { vertical: 'middle', horizontal: 'right' };
                cell.numFmt = '#,##0.00';
            } else {
                cell.alignment = { vertical: 'middle', horizontal: 'left' };
            }
        });
    }

    // 4. Apply auto-fitted column widths
    colWidths.forEach((width, idx) => {
        sheet.getColumn(idx + 1).width = Math.max(width, 12);
    });

    // 5. Write buffer and trigger download
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
