import React, { useState, useRef } from 'react';
import { Camera, Upload, X, Loader2 } from 'lucide-react';
import api from '../api/client';

interface PhotoUploadProps {
  currentPhotoUrl?: string;
  onPhotoUploaded: (url: string) => void;
}

export const PhotoUpload: React.FC<PhotoUploadProps> = ({ currentPhotoUrl, onPhotoUploaded }) => {
  const [preview, setPreview] = useState<string | null>(currentPhotoUrl || null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);

    // Validate size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError('Photo exceeds 5MB limit. Please choose a smaller image.');
      return;
    }

    // Validate type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Please upload a valid JPEG, PNG, or WebP image.');
      return;
    }

    // Show local preview immediately
    const reader = new FileReader();
    reader.onload = () => {
      setPreview(reader.result as string);
    };
    reader.readAsDataURL(file);

    // Upload to server/object storage
    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await api.post('/members/upload-photo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      onPhotoUploaded(res.data.photo_url);
    } catch (err: any) {
      console.error('Upload failed:', err);
      setError(err.response?.data?.detail || 'Failed to upload photo to storage.');
      setPreview(currentPhotoUrl || null);
    } finally {
      setIsUploading(false);
    }
  };

  const handleClear = () => {
    setPreview(null);
    onPhotoUploaded('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative group">
        <div className="w-24 h-24 rounded-full overflow-hidden bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center shadow-inner">
          {preview ? (
            <img
              src={preview.startsWith('http') || preview.startsWith('/uploads') ? preview : preview}
              alt="Member Preview"
              className="w-full h-full object-cover"
            />
          ) : (
            <Camera className="w-8 h-8 text-slate-400 group-hover:text-slate-600 transition-colors" />
          )}

          {isUploading && (
            <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center rounded-full backdrop-blur-2xs">
              <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
            </div>
          )}
        </div>

        {preview && !isUploading && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute -top-1 -right-1 p-1 bg-rose-500 text-white rounded-full hover:bg-rose-600 shadow-md transition-colors"
            title="Remove Photo"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex flex-col items-center">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleFileChange}
          disabled={isUploading}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors shadow-2xs"
        >
          <Upload className="w-3.5 h-3.5 text-emerald-600" />
          <span>{preview ? 'Change Photo' : 'Upload Photo'}</span>
        </button>
        <span className="text-[11px] text-slate-400 mt-1">JPG, PNG or WebP (max 5MB)</span>
      </div>

      {error && <p className="text-xs text-rose-600 text-center font-medium">{error}</p>}
    </div>
  );
};

