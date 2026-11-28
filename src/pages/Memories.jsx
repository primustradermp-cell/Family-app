import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Header } from '../components/Header';
import { AccessGate } from '../components/memories/AccessGate';
import { AlbumFilter } from '../components/memories/AlbumFilter';
import { MemoriesGallery } from '../components/memories/MemoriesGallery';
import { MemoriesHeader } from '../components/memories/MemoriesHeader';
import { MemoryLightbox } from '../components/memories/MemoryLightbox';
import { RemovedMemoriesModal } from '../components/memories/RemovedMemoriesModal';
import { UploadMemoriesModal } from '../components/memories/UploadMemoriesModal';
import { UploadProgress } from '../components/memories/UploadProgress';
import { ToastContainer } from '../components/Toast';
import { useMemories } from '../hooks/useMemories';
import { useMemoryUpload } from '../hooks/useMemoryUpload';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useToast } from '../hooks/useToast';

export function Memories({
  user,
  household,
  membership,
  membersById,
  onUpdateDisplayName,
  activePage,
  isVisible = true,
  onNavigate,
  isDark,
  onToggleTheme,
  onSignOut,
}) {
  const [activeAlbum, setActiveAlbum] = useState('All Memories');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isRemovedOpen, setIsRemovedOpen] = useState(false);
  const [selectedMemoryId, setSelectedMemoryId] = useState(null);

  const isOnline = useOnlineStatus();
  const { toasts, showToast, dismissToast } = useToast();

  const {
    memories,
    removedMemories,
    thumbnailUrls,
    totalCount,
    allAlbums,
    loading,
    loadingMore,
    hasLoaded,
    hasMore,
    setupRequired,
    error,
    realtimeStatus,
    loadMore,
    refetch,
    updateMemory,
    softDeleteMemory,
    restoreMemory,
  } = useMemories(household?.id, activeAlbum);

  const {
    items: uploadItems,
    isUploading,
    startUploads,
    retryItem,
    dismissItem,
    clearCompleted,
  } = useMemoryUpload({
    householdId: household?.id,
    userId: user?.id,
    onMemorySaved: () => {
      refetch();
    },
  });

  // Automatically clear completed items silently so no extra pop-up lingers on screen
  useEffect(() => {
    const hasCompleted = uploadItems.some((i) => i.status === 'completed');
    if (hasCompleted && !isUploading) {
      const timer = setTimeout(() => {
        clearCompleted();
      }, 450);
      return () => clearTimeout(timer);
    }
  }, [uploadItems, isUploading, clearCompleted]);

  // Notify cleanly if connection drops or restores
  const prevOnlineRef = useRef(isOnline);
  useEffect(() => {
    if (prevOnlineRef.current !== isOnline) {
      if (!isOnline) {
        showToast('Connection lost', 'error');
      } else {
        showToast('Back online', 'info');
      }
      prevOnlineRef.current = isOnline;
    }
  }, [isOnline, showToast]);

  const syncState = useMemo(() => {
    if (!isOnline) return 'offline';
    if (error) return 'reconnecting';
    if (setupRequired) return 'connecting';
    if (hasLoaded && realtimeStatus === 'subscribed') return 'synced';
    if (realtimeStatus === 'reconnecting') return 'reconnecting';
    return 'connecting';
  }, [isOnline, error, setupRequired, hasLoaded, realtimeStatus]);

  const selectedIndex = useMemo(
    () => memories.findIndex((m) => m.id === selectedMemoryId),
    [memories, selectedMemoryId]
  );
  const selectedMemory = selectedIndex >= 0 ? memories[selectedIndex] : null;

  const handleStartUpload = async (params) => {
    const res = await startUploads(params);
    if (!res?.error && res?.succeeded > 0) {
      // Close upload sheet cleanly with zero toast pop-up
      setIsUploadOpen(false);
    }
    return res;
  };

  const handleUpdateMemory = async (memoryId, values) => {
    const res = await updateMemory(memoryId, values);
    if (res?.error) {
      showToast('Could not update memory.', 'error');
      return res;
    }
    showToast('Saved');
    return res;
  };

  const handleSoftDelete = async (memory) => {
    const res = await softDeleteMemory(memory);
    if (res?.error) {
      showToast('Could not remove memory.', 'error');
      return res;
    }
    showToast('Removed from gallery', 'info');
    return res;
  };

  const handleRestore = async (memory) => {
    const res = await restoreMemory(memory);
    if (res?.error) {
      showToast('Could not restore memory.', 'error');
      return res;
    }
    showToast('Memory restored');
    return res;
  };

  const handleUpdateDisplayName = async (newName) => {
    if (!onUpdateDisplayName) return { error: null };
    const result = await onUpdateDisplayName(newName);
    if (result?.error) {
      showToast(result.error.message || 'Could not update name.', 'error');
      return result;
    }
    showToast(`Name saved as ${newName}`);
    return result;
  };

  const activeOrFailedUploads = useMemo(
    () => uploadItems.filter((i) => i.status !== 'completed'),
    [uploadItems]
  );
  const showFloatingProgress = !isUploadOpen && activeOrFailedUploads.length > 0;

  return (
    <>
      <div className="memories-canvas pb-safe-page min-h-screen transition-colors duration-200">
        <div className="px-safe mx-auto max-w-6xl sm:px-6 lg:px-8">
          <Header
            syncState={syncState}
            activePage={activePage}
            onNavigate={onNavigate}
            isDark={isDark}
            onToggleTheme={onToggleTheme}
            user={user}
            membership={membership}
            householdName={household?.name}
            onUpdateDisplayName={handleUpdateDisplayName}
            onSignOut={onSignOut}
          />

          <AccessGate
            user={user}
            household={household}
            membership={membership}
            onBackHome={() => onNavigate?.('home')}
          >
            <main className="space-y-4 sm:space-y-5">
              {/* Warm frosted header card */}
              <div className="rounded-card border border-cream-300/95 bg-cream-50/95 p-4 shadow-card backdrop-blur-sm transition-colors duration-200 dark:border-charcoal-750 dark:bg-charcoal-800/95 dark:shadow-card-dark sm:p-6">
                <MemoriesHeader
                  totalCount={totalCount}
                  activeAlbum={activeAlbum}
                  disabled={setupRequired}
                  onAddMemories={() => setIsUploadOpen(true)}
                />

                {!setupRequired && (
                  <div className="mt-4">
                    <AlbumFilter
                      albums={allAlbums}
                      activeAlbum={activeAlbum}
                      onSelectAlbum={setActiveAlbum}
                    />
                  </div>
                )}
              </div>

              {/* Active background upload status only while uploading or on error */}
              {showFloatingProgress && (
                <UploadProgress
                  items={activeOrFailedUploads}
                  compact
                  onRetry={retryItem}
                  onDismiss={dismissItem}
                  onClearCompleted={clearCompleted}
                />
              )}

              {error && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-terracotta-200 bg-terracotta-50 px-4 py-3 text-[14px] text-terracotta-600 dark:border-terracotta-300/35 dark:bg-terracotta-300/15 dark:text-terracotta-200"
                >
                  <div className="flex items-center gap-2.5">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                  <button
                    type="button"
                    onClick={refetch}
                    className="focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-cream-50 px-3.5 py-1 text-xs font-medium text-terracotta-600 shadow-sm dark:bg-charcoal-800 dark:text-terracotta-200"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Retry</span>
                  </button>
                </div>
              )}

              {/* Chronological Month/Year Memories Gallery */}
              <div className="rounded-card border border-cream-300/95 bg-cream-50/95 p-4 shadow-card backdrop-blur-sm transition-colors duration-200 dark:border-charcoal-750 dark:bg-charcoal-800/95 dark:shadow-card-dark sm:p-6">
                <MemoriesGallery
                  memories={memories}
                  thumbnailUrls={thumbnailUrls}
                  loading={loading && !hasLoaded}
                  loadingMore={loadingMore}
                  hasMore={hasMore}
                  activeAlbum={activeAlbum}
                  setupRequired={setupRequired}
                  removedCount={removedMemories.length}
                  onSelectMemory={(m) => setSelectedMemoryId(m.id)}
                  onLoadMore={loadMore}
                  onAddMemories={() => setIsUploadOpen(true)}
                  onOpenRemoved={() => setIsRemovedOpen(true)}
                />
              </div>
            </main>
          </AccessGate>
        </div>
      </div>

      <UploadMemoriesModal
        isOpen={isUploadOpen}
        availableAlbums={allAlbums}
        uploadItems={uploadItems}
        isUploading={isUploading}
        onClose={() => setIsUploadOpen(false)}
        onStartUpload={handleStartUpload}
        onRetryUpload={retryItem}
        onDismissUpload={dismissItem}
        onClearCompleted={clearCompleted}
      />

      <MemoryLightbox
        memory={selectedMemory}
        householdId={household?.id}
        membersById={membersById}
        currentUser={user}
        availableAlbums={allAlbums}
        hasPrev={selectedIndex > 0}
        hasNext={selectedIndex >= 0 && selectedIndex < memories.length - 1}
        onPrev={() => {
          if (selectedIndex > 0) setSelectedMemoryId(memories[selectedIndex - 1].id);
        }}
        onNext={() => {
          if (selectedIndex < memories.length - 1) {
            setSelectedMemoryId(memories[selectedIndex + 1].id);
          }
        }}
        onClose={() => setSelectedMemoryId(null)}
        onUpdateMemory={handleUpdateMemory}
        onSoftDeleteMemory={handleSoftDelete}
        onToast={showToast}
      />

      <RemovedMemoriesModal
        isOpen={isRemovedOpen}
        removedMemories={removedMemories}
        thumbnailUrls={thumbnailUrls}
        onClose={() => setIsRemovedOpen(false)}
        onRestore={handleRestore}
      />

      {isVisible && <ToastContainer toasts={toasts} onDismiss={dismissToast} />}
    </>
  );
}
