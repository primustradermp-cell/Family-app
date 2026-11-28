import { useEffect, useRef, useState } from 'react';
import { Film, Image as ImageIcon, Lock, Upload, X } from 'lucide-react';
import {
  detectMediaInfo,
  formatFileSize,
  PRESET_ALBUMS,
} from '../../lib/mediaMetadata';
import { UploadProgress } from './UploadProgress';

export function UploadMemoriesModal({
  isOpen,
  availableAlbums,
  uploadItems,
  isUploading,
  onClose,
  onStartUpload,
  onRetryUpload,
  onDismissUpload,
  onClearCompleted,
}) {
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [caption, setCaption] = useState('');
  const [memoryDate, setMemoryDate] = useState('');
  const [album, setAlbum] = useState('');
  const [customAlbum, setCustomAlbum] = useState('');
  const [showCustomAlbum, setShowCustomAlbum] = useState(false);
  const [validationError, setValidationError] = useState('');

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setValidationError('');
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const albumChoices = Array.from(
    new Set([
      ...PRESET_ALBUMS,
      ...(availableAlbums || []).filter((a) => a && a !== 'All Memories'),
    ])
  );

  const handleFileChange = (e) => {
    setValidationError('');
    const incoming = Array.from(e.target.files || []);
    if (!incoming.length) return;

    const valid = [];
    const invalidNames = [];
    for (const f of incoming) {
      if (detectMediaInfo(f)) {
        valid.push(f);
      } else {
        invalidNames.push(f.name);
      }
    }

    if (invalidNames.length) {
      setValidationError(`Unsupported file skipped: ${invalidNames.join(', ')}`);
    }

    if (valid.length) {
      setSelectedFiles((prev) => [...prev, ...valid]);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveSelected = (index) => {
    setSelectedFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError('');

    if (!selectedFiles.length) {
      setValidationError('Please select at least one photo or video.');
      return;
    }

    const chosenAlbum = showCustomAlbum ? customAlbum.trim() : album;
    const filesToUpload = [...selectedFiles];

    // Clear form inputs immediately so uploads proceed without freezing UI
    setSelectedFiles([]);
    setCaption('');
    setMemoryDate('');
    setAlbum('');
    setCustomAlbum('');
    setShowCustomAlbum(false);

    const result = await onStartUpload({
      files: filesToUpload,
      caption,
      memoryDate,
      album: chosenAlbum,
    });

    if (result?.error) {
      setValidationError(result.error.message || 'Could not start upload.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-memories-title"
      className="fixed inset-0 z-40 flex items-end justify-center bg-charcoal-900/45 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pb-safe animate-slide-up flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-sheet border border-cream-300 bg-cream-50 px-5 pt-3 shadow-soft dark:border-charcoal-750 dark:bg-charcoal-800 dark:shadow-card-dark sm:rounded-sheet sm:p-6">
        <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-cream-300 dark:bg-charcoal-750 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h3
              id="upload-memories-title"
              className="text-[20px] font-semibold tracking-[-0.015em] text-charcoal-700 dark:text-charcoal-50"
            >
              Add to Our Memories
            </h3>
            <p className="mt-0.5 text-[13px] text-charcoal-400 dark:text-charcoal-200">
              Uploaded in original untouched quality — no compression.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload modal"
            className="focus-ring -mr-1 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-charcoal-400 transition-colors hover:bg-cream-200 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:bg-charcoal-750 dark:hover:text-charcoal-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-0.5">
          {validationError && (
            <div
              role="alert"
              className="rounded-xl border border-terracotta-200 bg-terracotta-50 px-3.5 py-2.5 text-[13px] font-medium text-terracotta-600 dark:border-terracotta-300/35 dark:bg-terracotta-300/15 dark:text-terracotta-200"
            >
              {validationError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Native iPhone / Desktop File Picker */}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*,.heic,.heif,.mov,.mp4,.m4v"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="focus-ring flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl border border-dashed border-sage-300 bg-sage-50/75 px-4 py-3.5 text-[15px] font-medium text-sage-600 transition-all hover:border-sage-400 hover:bg-sage-100/70 active:scale-[0.99] dark:border-sage-350/45 dark:bg-sage-350/10 dark:text-sage-200 dark:hover:bg-sage-350/15"
              >
                <Upload className="h-4 w-4" />
                <span>
                  {selectedFiles.length > 0
                    ? `Add more photos or videos (${selectedFiles.length} selected)`
                    : 'Select Photos & Videos'}
                </span>
              </button>

              {selectedFiles.length > 0 && (
                <div className="mt-2.5 max-h-36 space-y-1.5 overflow-y-auto pr-0.5">
                  {selectedFiles.map((file, idx) => {
                    const info = detectMediaInfo(file);
                    return (
                      <div
                        key={`${file.name}-${file.size}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-cream-300/80 bg-cream-200/45 px-3 py-2 dark:border-charcoal-750 dark:bg-charcoal-850"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          {info?.mediaType === 'video' ? (
                            <Film className="h-4 w-4 shrink-0 text-terracotta-400 dark:text-terracotta-300" />
                          ) : (
                            <ImageIcon className="h-4 w-4 shrink-0 text-sage-500 dark:text-sage-350" />
                          )}
                          <span className="truncate text-[13.5px] font-medium text-charcoal-700 dark:text-charcoal-50">
                            {file.name}
                          </span>
                          <span className="shrink-0 text-[11.5px] text-charcoal-400 dark:text-charcoal-200/75">
                            {formatFileSize(file.size)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveSelected(idx)}
                          aria-label={`Remove ${file.name}`}
                          className="focus-ring inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-charcoal-400 hover:bg-cream-300/70 hover:text-charcoal-700 dark:hover:bg-charcoal-750"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Optional Caption */}
            <div>
              <label
                htmlFor="memory-caption"
                className="block text-[13.5px] font-medium text-charcoal-500 dark:text-charcoal-200"
              >
                Caption <span className="text-charcoal-400 dark:text-charcoal-200/70">(optional)</span>
              </label>
              <textarea
                id="memory-caption"
                rows={2}
                maxLength={400}
                placeholder="Write something about this memory..."
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="focus-ring mt-1.5 w-full resize-none rounded-xl border border-cream-300 bg-cream-200/45 px-3.5 py-2.5 text-[16px] text-charcoal-700 placeholder:text-charcoal-400 focus:border-sage-400 focus:bg-cream-50 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-50 dark:placeholder:text-charcoal-200/60 dark:focus:border-sage-350 sm:text-[15px]"
              />
            </div>

            {/* Optional Date (defaults to capture date if left blank) */}
            <div>
              <label
                htmlFor="memory-date"
                className="block text-[13.5px] font-medium text-charcoal-500 dark:text-charcoal-200"
              >
                Date{' '}
                <span className="text-charcoal-400 dark:text-charcoal-200/70">
                  (optional — uses photo date automatically)
                </span>
              </label>
              <input
                id="memory-date"
                type="date"
                value={memoryDate}
                onChange={(e) => setMemoryDate(e.target.value)}
                className="focus-ring mt-1.5 min-h-[48px] w-full rounded-xl border border-cream-300 bg-cream-200/45 px-3.5 py-2.5 text-[16px] text-charcoal-700 focus:border-sage-400 focus:bg-cream-50 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-50 dark:focus:border-sage-350 sm:text-[15px]"
              />
            </div>

            {/* Optional Album Selection + Custom Album */}
            <div>
              <span className="block text-[13.5px] font-medium text-charcoal-500 dark:text-charcoal-200">
                Album <span className="text-charcoal-400 dark:text-charcoal-200/70">(optional)</span>
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {albumChoices.map((name) => {
                  const active = !showCustomAlbum && album === name;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        setShowCustomAlbum(false);
                        setAlbum(active ? '' : name);
                      }}
                      aria-pressed={active}
                      className={`focus-ring inline-flex min-h-[38px] items-center rounded-full border px-3.5 py-1 text-[13px] font-medium transition-all active:scale-95 ${
                        active
                          ? 'border-sage-400 bg-sage-400 text-white dark:border-sage-350 dark:bg-sage-350 dark:text-charcoal-900'
                          : 'border-cream-300 bg-cream-200/50 text-charcoal-600 hover:border-sage-300 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-200'
                      }`}
                    >
                      {name}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setShowCustomAlbum((prev) => !prev);
                    setAlbum('');
                  }}
                  aria-pressed={showCustomAlbum}
                  className={`focus-ring inline-flex min-h-[38px] items-center rounded-full border px-3.5 py-1 text-[13px] font-medium transition-all active:scale-95 ${
                    showCustomAlbum
                      ? 'border-terracotta-400 bg-terracotta-400 text-white dark:border-terracotta-300 dark:bg-terracotta-300 dark:text-charcoal-900'
                      : 'border-dashed border-cream-300 bg-transparent text-charcoal-500 hover:border-sage-300 dark:border-charcoal-750 dark:text-charcoal-200'
                  }`}
                >
                  + Custom album
                </button>
              </div>

              {showCustomAlbum && (
                <input
                  type="text"
                  maxLength={40}
                  autoFocus
                  placeholder="e.g. Cornwall Trip, First Steps"
                  value={customAlbum}
                  onChange={(e) => setCustomAlbum(e.target.value)}
                  className="focus-ring mt-2.5 min-h-[46px] w-full rounded-xl border border-cream-300 bg-cream-200/45 px-3.5 py-2 text-[16px] text-charcoal-700 placeholder:text-charcoal-400 focus:border-sage-400 focus:bg-cream-50 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-50 sm:text-sm"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={!selectedFiles.length}
              className="focus-ring inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-sage-400 px-6 py-3 text-[15.5px] font-medium text-white shadow-sm transition-all hover:bg-sage-500 active:scale-[0.98] disabled:opacity-45 dark:bg-sage-350 dark:text-charcoal-900 dark:hover:bg-sage-300"
            >
              <Upload className="h-4 w-4" />
              <span>
                {selectedFiles.length > 1
                  ? `Upload ${selectedFiles.length} Memories`
                  : 'Upload Memories'}
              </span>
            </button>
          </form>

          {/* Live Upload Progress inside the modal */}
          {uploadItems.length > 0 && (
            <UploadProgress
              items={uploadItems}
              onRetry={onRetryUpload}
              onDismiss={onDismissUpload}
              onClearCompleted={onClearCompleted}
            />
          )}

          {isUploading && (
            <p className="text-center text-[12px] text-charcoal-400 dark:text-charcoal-200/80">
              You can close this window — uploads will continue safely in the background.
            </p>
          )}
        </div>

        <div className="mt-3 flex items-center justify-center gap-1.5 border-t border-cream-300/80 pt-3 text-[11.5px] text-charcoal-400 dark:border-charcoal-750 dark:text-charcoal-200/75">
          <Lock className="h-3 w-3 text-sage-500 dark:text-sage-350" />
          <span>Private household archive · Originals preserved byte-for-byte.</span>
        </div>
      </div>
    </div>
  );
}
