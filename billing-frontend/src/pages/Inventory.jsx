import React, { useEffect, useState, useMemo, useCallback } from 'react';
import PageHeader from '../components/common/PageHeader';
import TableSkeleton from '../components/common/TableSkeleton';
import AccordionGallery from '../components/AccordionGallery';
import api from '../services/api';
import {
  Warehouse,
  Plus,
  Minus,
  Search,
  IndianRupee,
  AlertTriangle,
  AlertCircle,
  Package,
  X,
  Trash2,
  Check,
  Image as ImageIcon,
  ChevronUp,
  ChevronDown,
  Pencil
} from 'lucide-react';
import { getOptimizedImageUrl } from '../utils/cloudinaryUpload';
import { getCurrentUser } from '../services/authService';
import ImageUploader from '../components/common/ImageUploader';

const Inventory = () => {
  const isAdmin = getCurrentUser()?.role === 'admin';
  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Low Stock' | 'Out of Stock' | 'In Stock'
  const [showGallery, setShowGallery] = useState(true);
  const [activeGalleryProductId, setActiveGalleryProductId] = useState(null);
  const [editingImageLabelId, setEditingImageLabelId] = useState(null);
  const [imageLabelDraft, setImageLabelDraft] = useState('');
  const [savingImageLabel, setSavingImageLabel] = useState(false);

  // + Add to Inventory Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [addMode, setAddMode] = useState('existing'); // 'existing' | 'new'
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [openingStock, setOpeningStock] = useState('0');
  const [unitCost, setUnitCost] = useState('');
  const [reorderLevel, setReorderLevel] = useState('5');
  const [newProduct, setNewProduct] = useState({
    productCode: '',
    name: '',
    hsn: '',
    category: 'Drip',
    unit: 'Nos',
    gstRate: '18',
    sellingPrice: '',
    imageUrl: '',
    imagePublicId: ''
  });
  const [saving, setSaving] = useState(false);

  // Quick Stock In / Stock Out Modal
  const [adjustModal, setAdjustModal] = useState({
    isOpen: false,
    product: null,
    type: 'in', // 'in' | 'out'
    qty: '1'
  });
  const [adjusting, setAdjusting] = useState(false);

  const fetchProducts = async () => {
    try {
      const res = await api.get('/products');
      const sorted = (res.data || []).sort((a, b) => {
        const codeA = (a.productCode || a.code || '').toLowerCase();
        const codeB = (b.productCode || b.code || '').toLowerCase();
        return codeA.localeCompare(codeB, undefined, { numeric: true, sensitivity: 'base' });
      });
      setAllProducts(sorted);
    } catch (err) {
      console.error('Failed to fetch inventory products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  // Only items with trackInventory === true belong in Warehouse Inventory
  const trackedProducts = useMemo(
    () => allProducts.filter((p) => p.trackInventory === true),
    [allProducts]
  );

  // Catalog items not yet tracked in Warehouse Inventory
  const untrackedProducts = useMemo(
    () => allProducts.filter((p) => !p.trackInventory),
    [allProducts]
  );

  // KPIs computed strictly from trackInventory === true
  const totalStockValue = useMemo(
    () =>
      trackedProducts.reduce(
        (sum, p) => sum + Math.max(0, Number(p.stockQty || 0)) * Number(p.purchasePrice || 0),
        0
      ),
    [trackedProducts]
  );

  const lowStockCount = useMemo(
    () =>
      trackedProducts.filter((p) => {
        const qty = Number(p.stockQty || 0);
        const threshold = Number(p.reorderLevel ?? 5);
        return qty > 0 && qty <= threshold;
      }).length,
    [trackedProducts]
  );

  const outOfStockCount = useMemo(
    () => trackedProducts.filter((p) => Number(p.stockQty || 0) <= 0).length,
    [trackedProducts]
  );

  const filteredTracked = useMemo(() => {
    return trackedProducts.filter((p) => {
      const term = searchTerm.trim().toLowerCase();
      const matchesSearch =
        !term ||
        (p.name || '').toLowerCase().includes(term) ||
        (p.productCode || p.code || '').toLowerCase().includes(term) ||
        (p.category || '').toLowerCase().includes(term);

      const qty = Number(p.stockQty || 0);
      const threshold = Number(p.reorderLevel ?? 5);
      const isOut = qty <= 0;
      const isLow = qty > 0 && qty <= threshold;
      const isIn = qty > threshold;

      let matchesStatus = true;
      if (statusFilter === 'Out of Stock') matchesStatus = isOut;
      else if (statusFilter === 'Low Stock') matchesStatus = isLow;
      else if (statusFilter === 'In Stock') matchesStatus = isIn;

      return matchesSearch && matchesStatus;
    });
  }, [trackedProducts, searchTerm, statusFilter]);

  // Gallery items for AccordionGallery (tracked warehouse items with images)
  const galleryItems = useMemo(
    () =>
      filteredTracked
        .filter((p) => p.imageUrl)
        .map((p) => ({
          image: getOptimizedImageUrl(p.imageUrl, 900, ''),
          label: p.imageLabel?.trim() || p.name,
          alt: `${p.imageLabel?.trim() || p.name} (${p.productCode || p.code || ''})`,
          product: p
        })),
    [filteredTracked]
  );

  const handleSaveImageLabel = async (productId) => {
    if (!isAdmin || savingImageLabel) return;
    const trimmed = imageLabelDraft.trim();
    setSavingImageLabel(true);
    try {
      await api.put(`/products/${productId}`, { imageLabel: trimmed });
      setAllProducts((prev) =>
        prev.map((p) => (p._id === productId ? { ...p, imageLabel: trimmed } : p))
      );
      setEditingImageLabelId(null);
      setImageLabelDraft('');
    } catch (error) {
      alert('Failed to update image name: ' + (error.response?.data?.error || error.message));
    } finally {
      setSavingImageLabel(false);
    }
  };

  const handleGalleryActiveChange = useCallback((_, item) => {
    if (item?.product?._id) {
      setActiveGalleryProductId(item.product._id);
    }
  }, []);

  const activeGalleryProduct = useMemo(() => {
    if (!galleryItems.length) return null;
    const found = galleryItems.find((g) => g.product._id === activeGalleryProductId);
    return found ? found.product : galleryItems[0].product;
  }, [galleryItems, activeGalleryProductId]);

  const handleSelectExistingCatalog = (id) => {
    setSelectedCatalogId(id);
    const matched = untrackedProducts.find((p) => p._id === id);
    if (matched) {
      setUnitCost(matched.purchasePrice ?? '');
      setReorderLevel(String(matched.reorderLevel ?? 5));
      setOpeningStock('0');
    }
  };

  const handleAddToInventory = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (addMode === 'existing') {
        if (!selectedCatalogId) {
          alert('Please select a product from the Product Catalog.');
          setSaving(false);
          return;
        }
        await api.put(`/products/${selectedCatalogId}`, {
          trackInventory: true,
          sourcingType: 'in_house',
          stockQty: Math.max(0, Number(openingStock) || 0),
          purchasePrice: Number(unitCost) || 0,
          reorderLevel: Number(reorderLevel) || 5
        });
      } else {
        if (!newProduct.name.trim() || !newProduct.productCode.trim()) {
          alert('Product Code and Name are required.');
          setSaving(false);
          return;
        }
        await api.post('/products', {
          productCode: newProduct.productCode.trim(),
          name: newProduct.name.trim(),
          hsn: newProduct.hsn.trim(),
          category: newProduct.category || 'Drip',
          unit: newProduct.unit || 'Nos',
          gstRate: Number(newProduct.gstRate) || 18,
          sellingPrice: Number(newProduct.sellingPrice) || 0,
          purchasePrice: Number(unitCost) || 0,
          stockQty: Math.max(0, Number(openingStock) || 0),
          reorderLevel: Number(reorderLevel) || 5,
          trackInventory: true,
          sourcingType: 'in_house',
          ...(isAdmin
            ? {
                imageUrl: newProduct.imageUrl || '',
                imagePublicId: newProduct.imagePublicId || ''
              }
            : {})
        });
      }

      setShowAddModal(false);
      setSelectedCatalogId('');
      setOpeningStock('0');
      setUnitCost('');
      setReorderLevel('5');
      setNewProduct({
        productCode: '',
        name: '',
        hsn: '',
        category: 'Drip',
        unit: 'Nos',
        gstRate: '18',
        sellingPrice: '',
        imageUrl: '',
        imagePublicId: ''
      });
      await fetchProducts();
    } catch (err) {
      console.error('Failed to add to inventory:', err);
      alert(err.response?.data?.error || 'Failed to add product to inventory');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmAdjust = async (e) => {
    e.preventDefault();
    if (!adjustModal.product) return;
    const qtyNum = Number(adjustModal.qty);
    if (!qtyNum || qtyNum <= 0) {
      alert('Please enter a valid positive quantity.');
      return;
    }

    setAdjusting(true);
    try {
      const delta = adjustModal.type === 'in' ? qtyNum : -qtyNum;
      await api.patch(`/products/${adjustModal.product._id}/stock`, { delta });
      setAdjustModal({ isOpen: false, product: null, type: 'in', qty: '1' });
      await fetchProducts();
    } catch (err) {
      console.error('Stock adjustment failed:', err);
      alert(err.response?.data?.error || 'Failed to update stock');
    } finally {
      setAdjusting(false);
    }
  };

  const handleRemoveFromInventory = async (product) => {
    if (
      !window.confirm(
        `Stop tracking "${product.name}" in Warehouse Inventory?\n(It will remain in your Product Catalog for Quotations & Invoices.)`
      )
    ) {
      return;
    }
    try {
      await api.put(`/products/${product._id}`, {
        trackInventory: false,
        stockQty: 0
      });
      await fetchProducts();
    } catch (err) {
      console.error('Failed to remove from inventory:', err);
      alert('Failed to update product');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-fadeIn">
        <PageHeader
          title="Warehouse Inventory"
          subtitle="Live stock balances and valuation strictly for warehouse-tracked products"
        />
        <TableSkeleton rows={6} cols={7} />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-[#F8FAFC] tracking-tight flex items-center gap-2.5">
            <Warehouse className="text-[#FF7A18]" size={28} />
            Warehouse Inventory
          </h1>
          <p className="text-xs text-[#94A3B8] font-medium mt-0.5">
            Live stock & capital valuation strictly for stocked / in-house items
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="btn btn-primary flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold shadow-lg shadow-[#FF7A18]/20 hover:shadow-[#FF7A18]/30 transition-all cursor-pointer"
        >
          <Plus size={18} /> Add to Inventory
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#111726] p-5 rounded-2xl border border-[#1F2B45] flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#22C55E]/15 border border-[#22C55E]/30 flex items-center justify-center text-[#22C55E]">
            <IndianRupee size={24} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
              Total Stock Investment
            </p>
            <h3 className="text-2xl font-black text-[#F8FAFC]">
              ₹{totalStockValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h3>
            <p className="text-[11px] text-[#22C55E] font-semibold mt-0.5">
              Across {trackedProducts.length} tracked SKU{trackedProducts.length === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        <div
          onClick={() => setStatusFilter(statusFilter === 'Low Stock' ? 'All' : 'Low Stock')}
          className={`bg-[#111726] p-5 rounded-2xl border transition-all cursor-pointer flex items-center gap-4 ${
            statusFilter === 'Low Stock' ? 'border-[#F59E0B] ring-2 ring-[#F59E0B]/30' : 'border-[#1F2B45]'
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-[#F59E0B]/10 border border-[#F59E0B]/20 flex items-center justify-center text-[#F59E0B]">
            <AlertTriangle size={24} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">Low Stock Alerts</p>
            <h3 className="text-2xl font-black text-[#F8FAFC]">{lowStockCount}</h3>
            <p className="text-[11px] text-[#F59E0B] font-bold mt-0.5">Click to filter</p>
          </div>
        </div>

        <div
          onClick={() => setStatusFilter(statusFilter === 'Out of Stock' ? 'All' : 'Out of Stock')}
          className={`bg-[#111726] p-5 rounded-2xl border transition-all cursor-pointer flex items-center gap-4 ${
            statusFilter === 'Out of Stock' ? 'border-[#EF4444] ring-2 ring-[#EF4444]/30' : 'border-[#1F2B45]'
          }`}
        >
          <div className="w-12 h-12 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/20 flex items-center justify-center text-[#EF4444]">
            <AlertCircle size={24} />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">Out of Stock</p>
            <h3 className="text-2xl font-black text-[#F8FAFC]">{outOfStockCount}</h3>
            <p className="text-[11px] text-[#EF4444] font-bold mt-0.5">Click to filter</p>
          </div>
        </div>
      </div>

      {/* Warehouse Visual Stock Showcase (AccordionGallery) */}
      {trackedProducts.length > 0 && (
        <div className="bg-[#111726] rounded-2xl border border-[#1F2B45] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ImageIcon size={18} className="text-[#FF7A18]" />
              <div>
                <h2 className="text-sm font-bold text-[#F8FAFC]">Warehouse Stock Showcase</h2>
                <p className="text-[11px] text-[#94A3B8]">
                  Hover or tap any product panel to inspect live stock & adjust quantities
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowGallery((prev) => !prev)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] bg-[#0B0F19] border border-[#1F2B45] cursor-pointer"
            >
              {showGallery ? (
                <>
                  <span>Hide Gallery</span>
                  <ChevronUp size={14} />
                </>
              ) : (
                <>
                  <span>Show Gallery ({galleryItems.length})</span>
                  <ChevronDown size={14} />
                </>
              )}
            </button>
          </div>

          {showGallery && (
            galleryItems.length > 0 ? (
              <div className="space-y-4">
                <AccordionGallery
                  items={galleryItems}
                  defaultIndex={0}
                  accentColor="#FF7A18"
                  overlayColor="#0B0F19"
                  textColor="#F8FAFC"
                  height={300}
                  gap={10}
                  radius={16}
                  expandRatio={0.52}
                  trigger="hover"
                  grayscale={true}
                  onActiveChange={handleGalleryActiveChange}
                />

                {/* Synced Active Product Details Strip */}
                {activeGalleryProduct && (() => {
                  const p = activeGalleryProduct;
                  const qty = Number(p.stockQty || 0);
                  const cost = Number(p.purchasePrice || 0);
                  const threshold = Number(p.reorderLevel ?? 5);
                  const val = Math.max(0, qty) * cost;
                  const isOut = qty <= 0;
                  const isLow = !isOut && qty <= threshold;

                  return (
                    <div className="bg-[#0B0F19] border border-[#1F2B45] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#172033] border border-[#1F2B45] text-[#FF7A18] shrink-0">
                          {p.productCode || p.code || '-'}
                        </span>
                        <div className="min-w-0 flex-1">
                          {editingImageLabelId === p._id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={imageLabelDraft}
                                onChange={(e) => setImageLabelDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleSaveImageLabel(p._id);
                                  } else if (e.key === 'Escape') {
                                    setEditingImageLabelId(null);
                                  }
                                }}
                                placeholder="Short display name for image..."
                                autoFocus
                                className="!w-64 max-w-full bg-[#111726] border border-[#FF7A18] rounded-lg px-2.5 py-1 text-xs font-semibold text-[#F8FAFC] outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveImageLabel(p._id)}
                                disabled={savingImageLabel}
                                className="p-1.5 rounded-lg bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 hover:bg-[#22C55E]/25 cursor-pointer"
                                title="Save Image Name"
                              >
                                <Check size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingImageLabelId(null)}
                                disabled={savingImageLabel}
                                className="p-1.5 rounded-lg bg-[#172033] text-[#94A3B8] border border-[#1F2B45] hover:text-[#F8FAFC] cursor-pointer"
                                title="Cancel"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 min-w-0">
                              <h3 className="text-sm font-bold text-[#F8FAFC] truncate">
                                {p.imageLabel?.trim() || p.name}
                              </h3>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingImageLabelId(p._id);
                                    setImageLabelDraft(p.imageLabel?.trim() || p.name || '');
                                  }}
                                  className="p-1 rounded-md text-[#94A3B8] hover:text-[#FF7A18] hover:bg-[#FF7A18]/10 transition-colors cursor-pointer shrink-0"
                                  title="Edit Image Display Name"
                                >
                                  <Pencil size={13} />
                                </button>
                              )}
                            </div>
                          )}
                          <p className="text-[11px] text-[#94A3B8]">
                            {p.category || 'General'} · {p.unit || 'Nos'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-5 text-xs">
                        <div>
                          <span className="text-[#94A3B8] block text-[10px] uppercase font-bold">On-Hand Stock</span>
                          <span className={`font-mono font-black text-sm ${isOut ? 'text-[#EF4444]' : isLow ? 'text-[#F59E0B]' : 'text-[#22C55E]'}`}>
                            {qty} {p.unit || 'Nos'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#94A3B8] block text-[10px] uppercase font-bold">Unit Cost</span>
                          <span className="font-mono font-semibold text-[#F8FAFC] text-sm">
                            ₹{cost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#94A3B8] block text-[10px] uppercase font-bold">Stock Value</span>
                          <span className="font-mono font-bold text-[#22C55E] text-sm">
                            ₹{val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setAdjustModal({ isOpen: true, product: p, type: 'in', qty: '1' })}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 hover:bg-[#22C55E]/25 cursor-pointer"
                          >
                            <Plus size={13} /> In
                          </button>
                          <button
                            onClick={() => setAdjustModal({ isOpen: true, product: p, type: 'out', qty: '1' })}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30 hover:bg-[#F59E0B]/25 cursor-pointer"
                          >
                            <Minus size={13} /> Out
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="bg-[#0B0F19] border border-dashed border-[#1F2B45] rounded-xl p-6 text-center text-xs text-[#94A3B8]">
                Upload product images in <strong>Product Catalog</strong> or <strong>Add to Inventory</strong> to showcase your warehouse stock visually here.
              </div>
            )
          )}
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="bg-[#111726] p-4 rounded-2xl border border-[#1F2B45] flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative flex-1 min-w-0 w-full">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8] pointer-events-none" size={16} />
          <input
            type="text"
            placeholder="Search warehouse items by name, code, category..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="!pl-10 w-full h-10 bg-[#0B0F19] border border-[#1F2B45] rounded-xl focus:border-[#FF7A18] text-sm text-[#F8FAFC] placeholder-[#94A3B8]/50 outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 w-full sm:!w-52 shrink-0 border border-[#1F2B45] rounded-xl text-xs font-semibold px-3 bg-[#0B0F19] text-[#F8FAFC] outline-none cursor-pointer focus:border-[#FF7A18]"
        >
          <option value="All">All Tracked Items</option>
          <option value="In Stock">In Stock</option>
          <option value="Low Stock">Low Stock</option>
          <option value="Out of Stock">Out of Stock</option>
        </select>
      </div>

      {/* Inventory Table */}
      <div className="bg-[#111726] rounded-2xl border border-[#1F2B45] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0B0F19] border-b border-[#1F2B45] text-[11px] uppercase tracking-wider font-extrabold text-[#94A3B8]">
                <th className="p-4">Code</th>
                <th className="p-4">Product Name</th>
                <th className="p-4 text-right">Unit Cost (₹)</th>
                <th className="p-4 text-right">On-Hand Stock</th>
                <th className="p-4 text-right">Reorder At</th>
                <th className="p-4 text-right">Stock Value (₹)</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Stock In / Out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2B45]">
              {filteredTracked.length > 0 ? (
                filteredTracked.map((p) => {
                  const qty = Number(p.stockQty || 0);
                  const cost = Number(p.purchasePrice || 0);
                  const threshold = Number(p.reorderLevel ?? 5);
                  const val = Math.max(0, qty) * cost;
                  const isOut = qty <= 0;
                  const isLow = !isOut && qty <= threshold;

                  return (
                    <tr key={p._id} className="hover:bg-[#172033]/50 transition-colors group">
                      <td className="p-4 font-mono text-xs font-bold text-[#FF7A18]">
                        {p.productCode || p.code || '-'}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          {p.imageUrl && (
                            <img
                              src={getOptimizedImageUrl(p.imageUrl, 96)}
                              alt={p.name}
                              className="w-10 h-10 bg-slate-100 border border-slate-300 rounded-md p-1 object-contain shrink-0"
                            />
                          )}
                          <div>
                            <div className="font-bold text-sm text-[#F8FAFC]">{p.name}</div>
                            <div className="text-[11px] text-[#94A3B8]">
                              {p.category || 'General'} · {p.unit || 'Nos'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-right font-mono text-xs text-[#94A3B8] tabular-nums">
                        ₹{cost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="p-4 text-right font-mono text-sm font-black tabular-nums">
                        <span className={isOut ? 'text-[#EF4444]' : isLow ? 'text-[#F59E0B]' : 'text-[#22C55E]'}>
                          {qty}
                        </span>
                      </td>
                      <td className="p-4 text-right font-mono text-xs text-[#94A3B8] tabular-nums">
                        {threshold}
                      </td>
                      <td className="p-4 text-right font-mono text-xs font-bold text-[#F8FAFC] tabular-nums">
                        ₹{val.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="p-4">
                        {isOut ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#EF4444]/10 text-[#EF4444] border border-[#EF4444]/30 whitespace-nowrap">
                            <AlertCircle size={12} /> Out of Stock
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#F59E0B]/10 text-[#F59E0B] border border-[#F59E0B]/30 whitespace-nowrap">
                            <AlertTriangle size={12} /> Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#22C55E]/10 text-[#22C55E] border border-[#22C55E]/30 whitespace-nowrap">
                            In Stock
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setAdjustModal({ isOpen: true, product: p, type: 'in', qty: '1' })}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30 hover:bg-[#22C55E]/25 cursor-pointer"
                            title="Stock In (Production / Purchase)"
                          >
                            <Plus size={13} /> In
                          </button>
                          <button
                            onClick={() => setAdjustModal({ isOpen: true, product: p, type: 'out', qty: '1' })}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30 hover:bg-[#F59E0B]/25 cursor-pointer"
                            title="Stock Out (Dispatch / Adjustment)"
                          >
                            <Minus size={13} /> Out
                          </button>
                          <button
                            onClick={() => handleRemoveFromInventory(p)}
                            className="p-1.5 text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#EF4444]/10 rounded-lg transition-colors cursor-pointer"
                            title="Stop Tracking in Inventory"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" className="text-center py-16">
                    <div className="flex flex-col items-center justify-center text-[#94A3B8]">
                      <Warehouse size={48} className="mb-3 opacity-20 text-[#FF7A18]" />
                      <p className="text-base font-bold text-[#F8FAFC]">
                        No warehouse inventory items tracked yet
                      </p>
                      <p className="text-xs text-[#94A3B8] mt-1 mb-4">
                        Add in-house stocked items (like 16mm LLDPE lateral coils) to track real stock & investment.
                      </p>
                      <button
                        onClick={() => setShowAddModal(true)}
                        className="btn btn-primary px-4 py-2 text-xs font-bold rounded-xl cursor-pointer flex items-center gap-1.5"
                      >
                        <Plus size={15} /> Add to Inventory
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* + Add to Inventory Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setShowAddModal(false);
          }}
        >
          <div className="w-full max-w-lg bg-[#111726] rounded-2xl border border-[#1F2B45] shadow-2xl p-6 animate-slideDown">
            <div className="flex items-center justify-between pb-3 border-b border-[#1F2B45] mb-4">
              <div className="flex items-center gap-2">
                <Warehouse className="text-[#FF7A18]" size={20} />
                <h3 className="text-base font-bold text-[#F8FAFC]">Add to Warehouse Inventory</h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-[#94A3B8] hover:text-[#F8FAFC] p-1 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#0B0F19] rounded-xl border border-[#1F2B45] mb-4">
              <button
                type="button"
                onClick={() => setAddMode('existing')}
                className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  addMode === 'existing' ? 'bg-[#FF7A18] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                From Product Catalog
              </button>
              <button
                type="button"
                onClick={() => setAddMode('new')}
                className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  addMode === 'new' ? 'bg-[#FF7A18] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                Create New In-House Item
              </button>
            </div>

            <form onSubmit={handleAddToInventory} className="space-y-4">
              {addMode === 'existing' ? (
                <div>
                  <label className="block text-xs font-bold text-[#94A3B8] uppercase mb-1">
                    Select Catalog Product *
                  </label>
                  <select
                    required
                    value={selectedCatalogId}
                    onChange={(e) => handleSelectExistingCatalog(e.target.value)}
                    className="w-full h-10 px-3 text-xs font-semibold bg-[#0B0F19] border border-[#1F2B45] rounded-xl text-[#F8FAFC] focus:border-[#FF7A18] outline-none"
                  >
                    <option value="">-- Choose a catalog product --</option>
                    {untrackedProducts.map((p) => (
                      <option key={p._id} value={p._id}>
                        [{p.productCode || p.code}] {p.name} ({p.category})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#94A3B8] uppercase mb-1">Code *</label>
                    <input
                      type="text"
                      required
                      value={newProduct.productCode}
                      onChange={(e) => setNewProduct({ ...newProduct, productCode: e.target.value })}
                      className="w-full h-9 px-3 text-xs bg-[#0B0F19] border border-[#1F2B45] rounded-xl text-[#F8FAFC] outline-none focus:border-[#FF7A18]"
                      placeholder="e.g. 1005"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#94A3B8] uppercase mb-1">Category</label>
                    <input
                      type="text"
                      value={newProduct.category}
                      onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                      className="w-full h-9 px-3 text-xs bg-[#0B0F19] border border-[#1F2B45] rounded-xl text-[#F8FAFC] outline-none focus:border-[#FF7A18]"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-[#94A3B8] uppercase mb-1">Product Name *</label>
                    <input
                      type="text"
                      required
                      value={newProduct.name}
                      onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                      className="w-full h-9 px-3 text-xs bg-[#0B0F19] border border-[#1F2B45] rounded-xl text-[#F8FAFC] outline-none focus:border-[#FF7A18]"
                      placeholder="e.g. 16mm Class 2 LLDPE Lateral Coil"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#94A3B8] uppercase mb-1">Selling Price (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={newProduct.sellingPrice}
                      onChange={(e) => setNewProduct({ ...newProduct, sellingPrice: e.target.value })}
                      className="w-full h-9 px-3 text-xs bg-[#0B0F19] border border-[#1F2B45] rounded-xl text-[#F8FAFC] outline-none focus:border-[#FF7A18]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#94A3B8] uppercase mb-1">Unit</label>
                    <input
                      type="text"
                      value={newProduct.unit}
                      onChange={(e) => setNewProduct({ ...newProduct, unit: e.target.value })}
                      className="w-full h-9 px-3 text-xs bg-[#0B0F19] border border-[#1F2B45] rounded-xl text-[#F8FAFC] outline-none focus:border-[#FF7A18]"
                    />
                  </div>
                  <div className="col-span-2">
                    <ImageUploader
                      isAdmin={isAdmin}
                      imageUrl={newProduct.imageUrl}
                      label="Product Image (Optional)"
                      compact={true}
                      onChange={({ imageUrl, imagePublicId }) =>
                        setNewProduct((prev) => ({ ...prev, imageUrl, imagePublicId }))
                      }
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#94A3B8] uppercase mb-1">Opening Stock *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={openingStock}
                    onChange={(e) => setOpeningStock(e.target.value)}
                    className="w-full h-9 px-3 text-xs font-bold bg-[#0B0F19] border border-[#1F2B45] rounded-xl text-[#FF7A18] outline-none focus:border-[#FF7A18]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#94A3B8] uppercase mb-1">Unit Cost (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    placeholder="Mfg/Purchase"
                    className="w-full h-9 px-3 text-xs bg-[#0B0F19] border border-[#1F2B45] rounded-xl text-[#F8FAFC] outline-none focus:border-[#FF7A18]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#94A3B8] uppercase mb-1">Low Stock Alert</label>
                  <input
                    type="number"
                    min="0"
                    value={reorderLevel}
                    onChange={(e) => setReorderLevel(e.target.value)}
                    className="w-full h-9 px-3 text-xs bg-[#0B0F19] border border-[#1F2B45] rounded-xl text-[#F8FAFC] outline-none focus:border-[#FF7A18]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-[#1F2B45]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-bold rounded-xl text-[#94A3B8] bg-[#172033] border border-[#1F2B45] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn btn-primary px-5 py-2 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <Check size={15} /> {saving ? 'Saving...' : 'Enable Inventory Tracking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock In / Stock Out Adjustment Modal */}
      {adjustModal.isOpen && adjustModal.product && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget && !adjusting)
              setAdjustModal({ isOpen: false, product: null, type: 'in', qty: '1' });
          }}
        >
          <form
            onSubmit={handleConfirmAdjust}
            className="w-full max-w-sm bg-[#111726] rounded-2xl border border-[#1F2B45] shadow-2xl p-6 animate-slideDown space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#1F2B45] pb-3">
              <h3 className="text-base font-bold text-[#F8FAFC]">
                {adjustModal.type === 'in' ? '+ Stock In (Add)' : '- Stock Out (Deduct)'}
              </h3>
              <button
                type="button"
                onClick={() => setAdjustModal({ isOpen: false, product: null, type: 'in', qty: '1' })}
                className="text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="text-xs text-[#94A3B8]">
              <p className="font-bold text-[#F8FAFC] text-sm">{adjustModal.product.name}</p>
              <p className="mt-1">
                Current Stock:{' '}
                <strong className="text-[#FF7A18]">{adjustModal.product.stockQty || 0}</strong>{' '}
                {adjustModal.product.unit || 'Nos'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#94A3B8] uppercase mb-1">
                Quantity to {adjustModal.type === 'in' ? 'Add' : 'Deduct'} *
              </label>
              <input
                type="number"
                min="1"
                required
                autoFocus
                value={adjustModal.qty}
                onChange={(e) => setAdjustModal((prev) => ({ ...prev, qty: e.target.value }))}
                className="w-full h-10 px-3 text-sm font-bold bg-[#0B0F19] border border-[#1F2B45] rounded-xl text-[#F8FAFC] focus:border-[#FF7A18] outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustModal({ isOpen: false, product: null, type: 'in', qty: '1' })}
                className="px-4 py-2 text-xs font-bold rounded-xl text-[#94A3B8] bg-[#172033] border border-[#1F2B45] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={adjusting}
                className={`px-5 py-2 text-xs font-bold rounded-xl text-white cursor-pointer ${
                  adjustModal.type === 'in'
                    ? 'bg-[#22C55E] hover:bg-[#16A34A]'
                    : 'bg-[#F59E0B] hover:bg-[#D97706]'
                }`}
              >
                {adjusting ? 'Updating...' : adjustModal.type === 'in' ? 'Confirm Stock In' : 'Confirm Stock Out'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default Inventory;
