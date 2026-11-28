import { useEffect, useRef, useState } from 'react';
import { Camera, Lock, Trash2, Upload, X } from 'lucide-react';
import { MemberBadge } from './MemberBadge';

export function ManagePhotosModal({
  isOpen,
  photos,
  uploading,
  setupRequired,
  membersById,
  currentUser,
  onClose,
  onUpload,
  onDelete,
}) {
  const [caption, setCaption] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setCaption('');
      setConfirmDeleteId(null);
      setErrorMsg('');
      return;
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !uploading) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, uploading, onClose]);

  if (!isOpen) return null;

  const handleFileChange = async (e) => {
    const files = e.target.files;
    if (!files?.length) return;
    setErrorMsg('');

    const result = await onUpload(files, caption);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    if (result?.error && !result.uploadedCount) {
      setErrorMsg(result.error.message || 'Could not upload photo.');
      return;
    }

    setCaption('');
  };

  const handleConfirmDelete = async (photo) => {
    setDeletingId(photo.id);
    setErrorMsg('');
    const result = await onDelete(photo);
    setDeletingId(null);
    setConfirmDeleteId(null);
    if (result?.error) {
      setErrorMsg(result.error.message || 'Could not delete photo.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-photos-title"
      className="fixed inset-0 z-40 flex items-end justify-center bg-charcoal-900/45 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !uploading) onClose();
      }}
    >
      <div className="pb-safe animate-slide-up flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-sheet border border-cream-300 bg-cream-50 px-5 pt-3 shadow-soft dark:border-charcoal-750 dark:bg-charcoal-800 dark:shadow-card-dark sm:rounded-sheet sm:p-6">
        <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-cream-300 dark:bg-charcoal-750 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h3
              id="manage-photos-title"
              className="text-[20px] font-semibold tracking-[-0.015em] text-charcoal-700 dark:text-charcoal-50"
            >
              Family Banner Photos
            </h3>
            <p className="mt-0.5 text-[13px] text-charcoal-400 dark:text-charcoal-200">
              Photos shuffle gently at the top every 10 seconds.
            </p>
          </div>

          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            aria-label="Close photos manager"
            className="focus-ring -mr-1 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-charcoal-400 transition-colors hover:bg-cream-200 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:bg-charcoal-750 dark:hover:text-charcoal-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-3.5 rounded-xl border border-terracotta-200 bg-terracotta-50 px-3.5 py-2.5 text-[13px] font-medium text-terracotta-600 dark:border-terracotta-300/35 dark:bg-terracotta-300/15 dark:text-terracotta-200"
          >
            {errorMsg}
          </div>
        )}

        {/* Upload controls */}
        {setupRequired ? (
          <div className="mt-4 rounded-2xl border border-cream-300 bg-cream-200/50 p-4 text-[13.5px] text-charcoal-600 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-200">
            Run <code className="rounded bg-cream-300/70 px-1.5 py-0.5 text-xs dark:bg-charcoal-750">supabase/add-family-photos.sql</code> in your Supabase SQL Editor first to create your private photo bucket.
          </div>
        ) : (
          <div className="mt-4 space-y-2.5 rounded-2xl border border-cream-300 bg-cream-200/45 p-3.5 dark:border-charcoal-750 dark:bg-charcoal-850/90">
            <div>
              <label htmlFor="photo-caption" className="sr-only">
                Optional caption
              </label>
              <input
                id="photo-caption"
                type="text"
                maxLength={80}
                disabled={uploading}
                placeholder="Optional caption (e.g. Beach day, First day of school)"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="focus-ring min-h-[46px] w-full rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2 text-[16px] text-charcoal-700 placeholder:text-charcoal-400 dark:border-charcoal-750 dark:bg-charcoal-800 dark:text-charcoal-50 dark:placeholder:text-charcoal-200/60 sm:text-sm"
              />
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="focus-ring inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-sage-400 px-5 py-2.5 text-[15px] font-medium text-white shadow-sm transition-all hover:bg-sage-500 active:scale-[0.98] disabled:opacity-60 dark:bg-sage-350 dark:text-charcoal-900 dark:hover:bg-sage-300"
            >
              <Upload className="h-4 w-4" />
              <span>{uploading ? 'Uploading photos…' : 'Choose photos from library'}</span>
            </button>
          </div>
        )}

        {/* Uploaded photo grid */}
        <div className="mt-4 flex-1 overflow-y-auto pr-0.5">
          {photos.length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {photos.map((photo) => {
                const isConfirming = confirmDeleteId === photo.id;
                const isDeleting = deletingId === photo.id;

                return (
                  <div
                    key={photo.id}
                    className="overflow-hidden rounded-2xl border border-cream-300 bg-cream-200/35 dark:border-charcoal-750 dark:bg-charcoal-850"
                  >
                    <div className="relative aspect-[4/3] bg-charcoal-850">
                      <img
                        src={photo.signedUrl}
                        alt={photo.caption || 'Family photo'}
                        loading="lazy"
                        className="h-full w-full object-cover object-[center_25%]"
                      />

                      {isConfirming ? (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-charcoal-900/75 p-2 text-center backdrop-blur-[2px]">
                          <p className="text-[11px] font-medium text-white">Remove photo?</p>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-white/30"
                            >
                              Keep
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleConfirmDelete(photo)}
                              className="rounded-full bg-terracotta-500 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-terracotta-600"
                            >
                              {isDeleting ? '…' : 'Delete'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(photo.id)}
                          aria-label="Delete photo"
                          className="focus-ring absolute right-1.5 top-1.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-charcoal-900/45 text-white backdrop-blur-sm transition-colors hover:bg-terracotta-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="space-y-1 p-2">
                      {photo.caption && (
                        <p className="truncate text-xs font-medium text-charcoal-700 dark:text-charcoal-50">
                          {photo.caption}
                        </p>
                      )}
                      <MemberBadge
                        createdBy={photo.created_by}
                        membersById={membersById}
                        currentUser={currentUser}
                        prefix=""
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-cream-300 bg-cream-200/35 px-4 py-7 text-center dark:border-charcoal-750 dark:bg-charcoal-850/50">
              <Camera className="mx-auto h-5 w-5 text-charcoal-400 dark:text-charcoal-200/75" />
              <p className="mt-2 text-sm font-medium text-charcoal-700 dark:text-charcoal-50">
                No photos uploaded yet
              </p>
              <p className="mt-0.5 text-xs text-charcoal-400 dark:text-charcoal-200">
                Select one or several photos from your camera roll above.
              </p>
            </div>
          )}
        </div>

        {/* Privacy reassurance footer */}
        <div className="mt-4 flex items-center justify-center gap-1.5 border-t border-cream-300/80 pt-3 text-[11.5px] text-charcoal-400 dark:border-charcoal-750 dark:text-charcoal-200/75">
          <Lock className="h-3 w-3 text-sage-500 dark:text-sage-350" />
          <span>Stored privately — visible only to your household.</span>
        </div>
      </div>
    </div>
  );
}
