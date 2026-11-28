import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatFriendlyDate } from '../../lib/dates';
import {
  formatDuration,
  formatFileSize,
  formatResolutionTag,
  getFileExtension,
  PRESET_ALBUMS,
} from '../../lib/mediaMetadata';
import {
  createValidatedOriginalSignedUrl,
  saveOriginalMemoryToDevice,
} from '../../lib/memoryStorage';
import { MemberBadge } from '../MemberBadge';
import { DeleteConfirmation } from './DeleteConfirmation';
import { MemoryActions } from './MemoryActions';

export function MemoryLightbox({
  memory,
  householdId,
  membersById,
  currentUser,
  availableAlbums,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
  onUpdateMemory,
  onSoftDeleteMemory,
  onToast,
}) {
  const [originalUrl, setOriginalUrl] = useState(null);
  const [loadingUrl, setLoadingUrl] = useState(true);
  const [mediaLoadError, setMediaLoadError] = useState(false);
  const [savingOriginal, setSavingOriginal] = useState(false);

  // Photo zoom & pan state
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef(null);
  const pinchStartDistRef = useRef(null);
  const pinchStartZoomRef = useRef(1);
  const swipeStartXRef = useRef(null);

  // Edit metadata & soft delete confirmation
  const [editing, setEditing] = useState(false);
  const [editCaption, setEditCaption] = useState('');
  const [editAlbum, setEditAlbum] = useState('');
  const [showCustomEditAlbum, setShowCustomEditAlbum] = useState(false);
  const [editDate, setEditDate] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const resetZoom = useCallback(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  // Generate a fresh short-lived (60s) signed URL for the ORIGINAL file whenever memory changes
  useEffect(() => {
    if (!memory || !householdId) return;

    let cancelled = false;
    setOriginalUrl(null);
    setLoadingUrl(true);
    setMediaLoadError(false);
    setEditing(false);
    setConfirmDelete(false);
    resetZoom();

    createValidatedOriginalSignedUrl(memory, householdId, 60)
      .then((url) => {
        if (cancelled) return;
        setOriginalUrl(url);
        setLoadingUrl(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadingUrl(false);
        setMediaLoadError(true);
        onToast?.(err?.message || 'Could not load original file.', 'error');
      });

    return () => {
      cancelled = true;
    };
  }, [memory, householdId, resetZoom, onToast]);

  // Keyboard navigation
  useEffect(() => {
    if (!memory) return;
    const handleKeyDown = (e) => {
      if (editing || confirmDelete) return;
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && hasPrev) onPrev();
      else if (e.key === 'ArrowRight' && hasNext) onNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [memory, editing, confirmDelete, hasPrev, hasNext, onPrev, onNext, onClose]);

  if (!memory) return null;

  const isVideo = memory.media_type === 'video';
  const extLabel = getFileExtension(memory.original_filename).toUpperCase();
  const resTag = formatResolutionTag(memory.width, memory.height, memory.media_type);
  const sizeTag = formatFileSize(memory.file_size);
  const durTag = isVideo ? formatDuration(memory.duration_seconds) : '';
  const qualitySummary = [resTag, extLabel, sizeTag, durTag].filter(Boolean).join(' · ');

  const handleSaveOriginal = async () => {
    if (savingOriginal) return;
    setSavingOriginal(true);
    try {
      const res = await saveOriginalMemoryToDevice(memory, householdId);
      if (res.method === 'share') {
        onToast?.(
          isVideo ? 'Choose "Save Video" to save to Photos' : 'Choose "Save Image" to save to Photos',
          'info'
        );
      } else if (res.method === 'download') {
        onToast?.('Original download started');
      }
    } catch (err) {
      onToast?.(err?.message || 'Could not download original.', 'error');
    } finally {
      setSavingOriginal(false);
    }
  };

  const handleOpenEdit = () => {
    setEditCaption(memory.caption || '');
    setEditAlbum(memory.album || '');
    setShowCustomEditAlbum(false);
    setEditDate(memory.memory_date || '');
    setEditing(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (savingEdit) return;
    setSavingEdit(true);
    const result = await onUpdateMemory(memory.id, {
      caption: editCaption,
      album: editAlbum,
      memory_date: editDate,
    });
    setSavingEdit(false);
    if (!result?.error) {
      setEditing(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    const result = await onSoftDeleteMemory(memory);
    setDeleting(false);
    setConfirmDelete(false);
    if (!result?.error) {
      onClose();
    }
  };

  // Touch pinch-to-zoom, pan when zoomed, or swipe between memories at 1x
  const handleTouchStart = (e) => {
    if (isVideo) return;
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistRef.current = Math.hypot(dx, dy);
      pinchStartZoomRef.current = zoom;
      swipeStartXRef.current = null;
      return;
    }

    if (e.touches.length === 1) {
      if (zoom > 1) {
        dragStartRef.current = {
          x: e.touches[0].clientX - offset.x,
          y: e.touches[0].clientY - offset.y,
        };
      } else {
        swipeStartXRef.current = e.touches[0].clientX;
      }
    }
  };

  const handleTouchMove = (e) => {
    if (isVideo) return;
    if (e.touches.length === 2 && pinchStartDistRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const nextZoom = Math.min(4, Math.max(1, pinchStartZoomRef.current * (dist / pinchStartDistRef.current)));
      setZoom(nextZoom);
      if (nextZoom <= 1.02) setOffset({ x: 0, y: 0 });
      return;
    }

    if (e.touches.length === 1 && zoom > 1 && dragStartRef.current) {
      setOffset({
        x: e.touches[0].clientX - dragStartRef.current.x,
        y: e.touches[0].clientY - dragStartRef.current.y,
      });
    }
  };

  const handleTouchEnd = (e) => {
    pinchStartDistRef.current = null;
    dragStartRef.current = null;

    if (!isVideo && zoom === 1 && swipeStartXRef.current !== null && e.changedTouches?.length) {
      const diff = e.changedTouches[0].clientX - swipeStartXRef.current;
      swipeStartXRef.current = null;
      if (Math.abs(diff) > 55) {
        if (diff < 0 && hasNext) onNext();
        else if (diff > 0 && hasPrev) onPrev();
      }
    }
  };

  const albumChoices = Array.from(
    new Set([
      ...PRESET_ALBUMS,
      ...(availableAlbums || []).filter((a) => a && a !== 'All Memories'),
    ])
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={memory.caption || memory.original_filename}
      className="fixed inset-0 z-40 flex flex-col bg-charcoal-900/95 text-charcoal-50 backdrop-blur-md animate-fade-in"
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between gap-3 px-4 pb-3"
        style={{ paddingTop: 'max(0.875rem, env(safe-area-inset-top))' }}
      >
        <div className="min-w-0">
          <p className="truncate text-[14.5px] font-medium text-white">
            {formatFriendlyDate(memory.memory_date)}
          </p>
          {qualitySummary && (
            <p className="truncate text-[11.5px] text-white/60">{qualitySummary}</p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!isVideo && originalUrl && !mediaLoadError && (
            <>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.75).toFixed(2))))}
                disabled={zoom <= 1}
                aria-label="Zoom out"
                className="focus-ring hidden h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 disabled:opacity-35 sm:inline-flex"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.75).toFixed(2))))}
                disabled={zoom >= 3.5}
                aria-label="Zoom in"
                className="focus-ring hidden h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 disabled:opacity-35 sm:inline-flex"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              {zoom > 1 && (
                <button
                  type="button"
                  onClick={resetZoom}
                  aria-label="Reset zoom"
                  className="focus-ring inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close viewer"
            className="focus-ring inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Main Media Stage */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-2 sm:px-14"
      >
        {hasPrev && (
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous memory"
            className="focus-ring absolute left-3 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:inline-flex"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        {hasNext && (
          <button
            type="button"
            onClick={onNext}
            aria-label="Next memory"
            className="focus-ring absolute right-3 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:inline-flex"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}

        {loadingUrl ? (
          <div className="flex flex-col items-center gap-3 text-white/75">
            <Loader2 className="h-7 w-7 animate-spin text-sage-350" />
            <p className="text-xs font-medium">Loading original quality…</p>
          </div>
        ) : mediaLoadError || !originalUrl ? (
          <div className="max-w-sm rounded-2xl border border-white/15 bg-white/5 p-6 text-center">
            {isVideo ? (
              <Film className="mx-auto h-8 w-8 text-sage-350" />
            ) : (
              <ImageIcon className="mx-auto h-8 w-8 text-sage-350" />
            )}
            <p className="mt-3 text-[15px] font-medium text-white">
              Preview not supported in this browser
            </p>
            <p className="mt-1 text-[13px] text-white/70">
              Your original {extLabel || 'media'} file ({sizeTag}) is safely stored untouched. Use{' '}
              <span className="font-medium text-white">Save Original</span> below to view or save it directly on your device.
            </p>
          </div>
        ) : isVideo ? (
          <video
            key={originalUrl}
            src={originalUrl}
            controls
            playsInline
            preload="metadata"
            onError={() => setMediaLoadError(true)}
            className="max-h-full max-w-full rounded-xl bg-black/40 shadow-soft"
          />
        ) : (
          <img
            src={originalUrl}
            alt={memory.caption || memory.original_filename}
            onError={() => setMediaLoadError(true)}
            onDoubleClick={() => {
              if (zoom > 1) resetZoom();
              else setZoom(2.25);
            }}
            draggable={false}
            style={{
              transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
            }}
            className="max-h-full max-w-full select-none object-contain transition-transform duration-150 ease-out"
          />
        )}
      </div>

      {/* Bottom Details & Actions */}
      <div
        className="border-t border-white/10 bg-charcoal-900/85 px-4 pt-3.5 backdrop-blur-md sm:px-6"
        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
      >
        <div className="mx-auto max-w-2xl space-y-3">
          {editing ? (
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <input
                type="text"
                maxLength={400}
                value={editCaption}
                onChange={(e) => setEditCaption(e.target.value)}
                placeholder="Write a caption..."
                aria-label="Edit caption"
                className="focus-ring min-h-[46px] w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-[16px] text-white placeholder:text-white/50 sm:text-sm"
              />

              <div className="space-y-2.5">
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  aria-label="Edit memory date"
                  className="focus-ring min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[16px] text-white sm:w-48 sm:text-sm"
                />

                <div>
                  <span className="mb-1.5 block text-[11.5px] font-medium uppercase tracking-wider text-white/65">
                    Album tag
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {albumChoices.map((choice) => {
                      const active = !showCustomEditAlbum && editAlbum === choice;
                      return (
                        <button
                          key={choice}
                          type="button"
                          onClick={() => {
                            setShowCustomEditAlbum(false);
                            setEditAlbum(active ? '' : choice);
                          }}
                          aria-pressed={active}
                          className={`focus-ring inline-flex min-h-[36px] items-center rounded-full border px-3.5 py-1 text-[12.5px] font-semibold transition-all active:scale-95 ${
                            active
                              ? 'border-sage-350 bg-sage-350 text-charcoal-900 shadow-sm'
                              : 'border-white/20 bg-white/10 text-white/90 hover:bg-white/20'
                          }`}
                        >
                          {choice}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        setShowCustomEditAlbum((prev) => !prev);
                        if (!showCustomEditAlbum) setEditAlbum('');
                      }}
                      aria-pressed={showCustomEditAlbum}
                      className={`focus-ring inline-flex min-h-[36px] items-center rounded-full border px-3 py-1 text-[12.5px] font-medium transition-all active:scale-95 ${
                        showCustomEditAlbum
                          ? 'border-terracotta-300 bg-terracotta-300 text-charcoal-900'
                          : 'border-dashed border-white/25 bg-transparent text-white/75 hover:bg-white/10'
                      }`}
                    >
                      + Custom
                    </button>
                  </div>

                  {showCustomEditAlbum && (
                    <input
                      type="text"
                      maxLength={40}
                      autoFocus
                      value={editAlbum}
                      onChange={(e) => setEditAlbum(e.target.value)}
                      placeholder="New album name..."
                      aria-label="Custom album name"
                      className="focus-ring mt-2 min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-[16px] text-white placeholder:text-white/50 sm:text-sm"
                    />
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditing(false)}
                  className="focus-ring min-h-[42px] rounded-full px-4 py-1.5 text-sm font-medium text-white/80 hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="focus-ring min-h-[42px] rounded-full bg-sage-350 px-5 py-1.5 text-sm font-medium text-charcoal-900 hover:bg-sage-300 disabled:opacity-50"
                >
                  {savingEdit ? 'Saving…' : 'Save details'}
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="space-y-1.5">
                {memory.caption && (
                  <p className="text-[15px] leading-snug text-white">{memory.caption}</p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {memory.album && (
                    <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11.5px] font-medium text-white/90">
                      {memory.album}
                    </span>
                  )}
                  <MemberBadge
                    createdBy={memory.uploaded_by}
                    membersById={membersById}
                    currentUser={currentUser}
                  />
                </div>
              </div>

              <MemoryActions
                savingOriginal={savingOriginal}
                onSaveOriginal={handleSaveOriginal}
                onEditDetails={handleOpenEdit}
                onRequestDelete={() => setConfirmDelete(true)}
              />
            </>
          )}
        </div>
      </div>

      <DeleteConfirmation
        memory={confirmDelete ? memory : null}
        deleting={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
