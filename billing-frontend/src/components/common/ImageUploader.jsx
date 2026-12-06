import React, { useState } from 'react';
import { Image as ImageIcon, Upload, Loader, Lock } from 'lucide-react';
import { uploadProductImage, getOptimizedImageUrl } from '../../utils/cloudinaryUpload';

/**
 * ImageUploader
 *
 * Reusable Cloudinary product image uploader with fixed neutral thumbnail framing
 * (`bg-slate-100 border border-slate-300 rounded-md p-1 object-contain`) for Light/Dark mode consistency.
 * Upload, Replace, and Remove controls are strictly restricted to `isAdmin === true`.
 */
const ImageUploader = ({
    imageUrl = '',
    onChange,
    isAdmin = false,
    label = 'Product Image (Optional · Hosted on Cloudinary)',
    compact = false
}) => {
    const [uploading, setUploading] = useState(false);

    const handleFileChange = async (e) => {
        if (!isAdmin) return;
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        try {
            const result = await uploadProductImage(file);
            onChange?.(result);
        } catch (err) {
            console.error('Image upload failed:', err);
            alert(err.message || 'Failed to upload image');
        } finally {
            setUploading(false);
            e.target.value = '';
        }
    };

    const handleRemove = () => {
        if (!isAdmin) return;
        onChange?.({ imageUrl: '', imagePublicId: '' });
    };

    return (
        <div>
            {label && (
                <label className="block text-xs font-bold text-[#94A3B8] uppercase tracking-wider mb-1.5">
                    {label}
                </label>
            )}
            <div className={`flex flex-wrap items-center gap-3 bg-[#0B0F19] border border-[#1F2B45] rounded-xl ${compact ? 'p-2.5' : 'p-3'}`}>
                {imageUrl ? (
                    <img
                        src={getOptimizedImageUrl(imageUrl, compact ? 120 : 160)}
                        alt="Product preview"
                        className={`${compact ? 'w-12 h-12' : 'w-16 h-16'} bg-slate-100 border border-slate-300 rounded-md p-1 object-contain shrink-0`}
                    />
                ) : (
                    <div className={`${compact ? 'w-12 h-12' : 'w-16 h-16'} bg-slate-100 border border-slate-300 rounded-md p-1 flex items-center justify-center text-slate-400 shrink-0`}>
                        <ImageIcon size={compact ? 18 : 22} />
                    </div>
                )}

                {isAdmin ? (
                    <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#172033] hover:bg-[#1F2B45] text-[#F8FAFC] border border-[#1F2B45] cursor-pointer transition-colors">
                            {uploading ? (
                                <>
                                    <Loader size={13} className="animate-spin text-[#FF7A18]" />
                                    <span>Uploading...</span>
                                </>
                            ) : (
                                <>
                                    <Upload size={13} className="text-[#FF7A18]" />
                                    <span>{imageUrl ? (compact ? 'Replace' : 'Change Image') : 'Upload Image'}</span>
                                </>
                            )}
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleFileChange}
                                disabled={uploading}
                                className="hidden"
                            />
                        </label>

                        {imageUrl && (
                            <button
                                type="button"
                                onClick={handleRemove}
                                disabled={uploading}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold text-[#EF4444] bg-[#EF4444]/10 hover:bg-[#EF4444]/20 border border-[#EF4444]/30 cursor-pointer disabled:opacity-50"
                            >
                                Remove
                            </button>
                        )}
                        {!compact && (
                            <span className="text-[11px] text-[#64748B]">JPG, PNG, or WebP up to 5 MB</span>
                        )}
                    </div>
                ) : (
                    <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                        <Lock size={12} className="text-[#FF7A18] shrink-0" />
                        <span>Only admins can upload, replace, or remove product images.</span>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ImageUploader;
