import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Camera, Loader2, Trash2, Upload } from 'lucide-react';
import { useToast } from '../../hooks/useToast';
import { getApiErrorMessage, profileApi } from '../../services/api';
import type { UserProfile } from '../../types';

interface ProfileAvatarProps {
  user: UserProfile;
  onUserChange: (updated: UserProfile) => void;
  editable?: boolean;
  size?: 'sm' | 'lg';
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png'];
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export function ProfileAvatar({
  user,
  onUserChange,
  editable = false,
  size = 'lg',
}: ProfileAvatarProps) {
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const initials = user.full_name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'U';

  const activeImageSrc = previewUrl ?? user.profile_image;

  const handleFilePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      showToast('error', 'Only JPG, JPEG, and PNG images are allowed.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_BYTES) {
      showToast('error', 'Image must be 2 MB or smaller.');
      e.target.value = '';
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    e.target.value = '';
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setBusy(true);
    try {
      const updated = await profileApi.uploadImage(selectedFile);
      onUserChange(updated);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setSelectedFile(null);
      showToast('success', 'Profile picture updated successfully.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setSelectedFile(null);
      return;
    }
    if (!user.profile_image) return;
    setBusy(true);
    try {
      const updated = await profileApi.removeImage();
      onUserChange(updated);
      showToast('success', 'Profile picture removed.');
    } catch (err) {
      showToast('error', getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const dims = size === 'lg' ? 'w-24 h-24 text-2xl' : 'w-8 h-8 text-xs';

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-4">
      <div className="relative shrink-0">
        {activeImageSrc ? (
          <img
            src={activeImageSrc}
            alt={`${user.full_name} avatar`}
            className={`${dims} rounded-2xl object-cover border-2 border-white shadow-sm bg-slate-100`}
          />
        ) : (
          <div
            className={`${dims} rounded-2xl bg-emerald-600 text-white font-bold flex items-center justify-center border-2 border-white shadow-sm`}
          >
            {initials}
          </div>
        )}
        {editable && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            aria-label="Choose profile picture"
            className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-emerald-700 hover:border-emerald-300 shadow-xs flex items-center justify-center cursor-pointer transition"
          >
            <Camera className="w-4 h-4" />
          </button>
        )}
      </div>

      {editable && (
        <div className="space-y-2">
          <input
            ref={inputRef}
            type="file"
            accept=".jpg,.jpeg,.png,image/jpeg,image/png"
            onChange={handleFilePick}
            className="hidden"
            aria-label="Upload avatar image"
          />
          <div className="flex flex-wrap items-center gap-2">
            {selectedFile ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleUpload()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                Save Picture
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50 transition cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                {user.profile_image ? 'Change Picture' : 'Upload Picture'}
              </button>
            )}

            {(user.profile_image || selectedFile) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRemove()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium hover:bg-rose-100 disabled:opacity-60 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {selectedFile ? 'Cancel Preview' : 'Remove'}
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500">JPG, JPEG, or PNG up to 2 MB.</p>
        </div>
      )}
    </div>
  );
}
