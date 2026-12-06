/**
 * Uploads a product image directly to Cloudinary using an unsigned upload preset.
 * Returns the secure HTTPS URL of the uploaded image.
 */
export async function uploadProductImage(file) {
    if (!file) throw new Error('No file selected.');
    if (!file.type.startsWith('image/')) {
        throw new Error('Please select a valid image file (JPG, PNG, WebP).');
    }
    const maxBytes = 5 * 1024 * 1024; // 5 MB
    if (file.size > maxBytes) {
        throw new Error('Image size must be 5 MB or less.');
    }

    const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || !uploadPreset) {
        throw new Error('Cloudinary environment variables are not configured.');
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', uploadPreset);
    formData.append('folder', 'fineflow/products');

    const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
        method: 'POST',
        body: formData
    });

    const data = await response.json();
    if (!response.ok) {
        throw new Error(data?.error?.message || 'Cloudinary image upload failed.');
    }

    return {
        imageUrl: data.secure_url,
        imagePublicId: data.public_id || ''
    };
}

/**
 * Inserts Cloudinary auto-format, auto-quality, and thumbnail sizing transforms
 * into a Cloudinary /upload/ URL for fast rendering in tables and modals.
 */
export function getOptimizedImageUrl(url, width = 120, crop = 'fill') {
    if (!url || typeof url !== 'string') return '';
    if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
        return url;
    }
    const transform = crop ? `f_auto,q_auto,w_${width},c_${crop}` : `f_auto,q_auto,w_${width}`;
    return url.replace('/upload/', `/upload/${transform}/`);
}
