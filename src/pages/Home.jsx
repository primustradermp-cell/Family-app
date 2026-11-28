import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ChevronRight, RefreshCw, ShoppingBag } from 'lucide-react';
import { AddEventModal } from '../components/AddEventModal';
import { ArchivedRemindersModal } from '../components/ArchivedRemindersModal';
import { Calendar } from '../components/Calendar';
import { EventDetailModal } from '../components/EventDetailModal';
import { FamilyHeroBanner } from '../components/FamilyHeroBanner';
import { Header } from '../components/Header';
import { ManagePhotosModal } from '../components/ManagePhotosModal';
import { MobileQuickAction } from '../components/MobileQuickAction';
import { ReminderBoard } from '../components/ReminderBoard';
import { ShoppingListModal } from '../components/ShoppingListModal';
import { ToastContainer } from '../components/Toast';
import { useEvents } from '../hooks/useEvents';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { usePhotos } from '../hooks/usePhotos';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { useReminders } from '../hooks/useReminders';
import { useShoppingList } from '../hooks/useShoppingList';
import { useToast } from '../hooks/useToast';
import { formatDueDate, formatFriendlyDate, formatTime, getTodayKey } from '../lib/dates';
import { notifyHousehold } from '../lib/pushNotifications';

export function Home({
  user,
  household,
  membership,
  membersById,
  onUpdateDisplayName,
  onUpdatePassword,
  activePage,
  isVisible = true,
  onNavigate,
  isDark,
  onToggleTheme,
  onSignOut,
}) {
  const [selectedDateKey, setSelectedDateKey] = useState(() => getTodayKey());
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isArchivedOpen, setIsArchivedOpen] = useState(false);
  const [isPhotosModalOpen, setIsPhotosModalOpen] = useState(false);
  const [isShoppingOpen, setIsShoppingOpen] = useState(false);
  const [eventModalDate, setEventModalDate] = useState(() => getTodayKey());
  const [editingEvent, setEditingEvent] = useState(null);
  const [activeEvent, setActiveEvent] = useState(null);

  const quickAddInputRef = useRef(null);
  const isOnline = useOnlineStatus();
  const { toasts, showToast, dismissToast } = useToast();

  const {
    events,
    suggestions: eventSuggestions,
    loading: eventsLoading,
    hasLoaded: eventsLoaded,
    error: eventsError,
    realtimeStatus: eventsRtStatus,
    refetch: refetchEvents,
    addEvent,
    updateEvent,
    deleteEvent,
  } = useEvents(household.id, user.id);

  const {
    activeReminders,
    completedReminders,
    archivedReminders,
    suggestions: reminderSuggestions,
    loading: remindersLoading,
    hasLoaded: remindersLoaded,
    error: remindersError,
    realtimeStatus: remindersRtStatus,
    refetch: refetchReminders,
    addReminder,
    toggleComplete,
    togglePin,
    updateReminder,
    deleteReminder,
  } = useReminders(household.id, user.id);

  const {
    photos,
    loading: photosLoading,
    uploading: photosUploading,
    setupRequired: photosSetupRequired,
    uploadPhotos,
    deletePhoto,
  } = usePhotos(household.id, user.id);

  const {
    pendingItems: shoppingPending,
    collectedItems: shoppingCollected,
    suggestions: shoppingSuggestions,
    loading: shoppingLoading,
    setupRequired: shoppingSetupRequired,
    addItem: addShoppingItem,
    toggleCollected: toggleShoppingCollected,
    deleteItem: deleteShoppingItem,
    clearCollectedNow: clearShoppingCollected,
  } = useShoppingList(household.id, user.id);

  const pushNotifications = usePushNotifications(household.id, user.id);

  // Keep open EventDetailModal updated if the other spouse edits or deletes it live
  useEffect(() => {
    if (!activeEvent) return;
    const latest = events.find((e) => e.id === activeEvent.id);
    if (!latest) {
      setActiveEvent(null);
    } else if (latest.updated_at !== activeEvent.updated_at) {
      setActiveEvent(latest);
    }
  }, [events, activeEvent]);

  // Notify cleanly when internet drops or reconnects
  const prevOnlineRef = useRef(isOnline);
  useEffect(() => {
    if (prevOnlineRef.current !== isOnline) {
      if (!isOnline) {
        showToast('Connection lost. Changes will resume when you are back online.', 'error');
      } else {
        showToast('Back online and syncing.', 'info');
      }
      prevOnlineRef.current = isOnline;
    }
  }, [isOnline, showToast]);

  // Only report synced when Supabase has actually loaded both tables AND subscribed to Realtime
  const syncState = useMemo(() => {
    if (!isOnline) return 'offline';
    if (eventsError || remindersError) return 'reconnecting';
    if (
      eventsLoaded &&
      remindersLoaded &&
      eventsRtStatus === 'subscribed' &&
      remindersRtStatus === 'subscribed'
    ) {
      return 'synced';
    }
    if (eventsRtStatus === 'reconnecting' || remindersRtStatus === 'reconnecting') {
      return 'reconnecting';
    }
    return 'connecting';
  }, [
    isOnline,
    eventsError,
    remindersError,
    eventsLoaded,
    remindersLoaded,
    eventsRtStatus,
    remindersRtStatus,
  ]);

  const handleOpenAddEvent = (dateKey) => {
    setEditingEvent(null);
    setEventModalDate(dateKey || selectedDateKey);
    setIsEventModalOpen(true);
  };

  const handleQuickAddReminderFocus = () => {
    const input = quickAddInputRef.current;
    if (input) {
      // Focus synchronously inside the tap gesture so iOS opens the keyboard right away
      input.focus();
      requestAnimationFrame(() => {
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    } else {
      const section = document.getElementById('key-reminders');
      section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleOpenEditEvent = (event) => {
    setActiveEvent(null);
    setEditingEvent(event);
    setEventModalDate(event.event_date);
    setIsEventModalOpen(true);
  };

  const handleSaveEvent = async (values, existingEvent) => {
    if (existingEvent) {
      const result = await updateEvent(existingEvent.id, values);
      if (result.error) {
        showToast('Could not update event.', 'error');
        return result;
      }
      setSelectedDateKey(values.event_date);
      showToast('Event updated');
      return result;
    }

    const result = await addEvent(values);
    if (result.error) {
      showToast('Could not add event.', 'error');
      return result;
    }
    setSelectedDateKey(values.event_date);
    showToast('Event added');
    const timeText = formatTime(values.event_time);
    const dateText = formatFriendlyDate(values.event_date);
    notifyHousehold({
      kind: 'event',
      title: values.title,
      detail: timeText ? `${dateText} at ${timeText}` : dateText,
    });
    return result;
  };

  const handleDeleteEvent = async (event) => {
    const result = await deleteEvent(event.id);
    if (result.error) {
      showToast('Could not delete event.', 'error');
      return;
    }
    setActiveEvent(null);
    showToast('Event removed', 'info');
  };

  const handleAddReminder = async (values) => {
    const result = await addReminder(values);
    if (result.error) {
      showToast(result.error.message || 'Could not add reminder.', 'error');
      return result;
    }
    showToast('Reminder added');
    const dueInfo = values.due_date ? formatDueDate(values.due_date) : null;
    notifyHousehold({
      kind: 'reminder',
      title: values.title,
      detail: dueInfo ? `Due ${dueInfo.label}` : '',
    });
    return result;
  };

  const handleAddShoppingItem = async (name) => {
    const result = await addShoppingItem(name);
    if (!result?.error) {
      notifyHousehold({
        kind: 'shopping',
        title: name.trim(),
      });
    }
    return result;
  };

  const handleTogglePush = async () => {
    if (pushNotifications.isSubscribed) {
      const res = await pushNotifications.disableNotifications();
      if (res?.error) {
        showToast(res.error.message || 'Could not turn off notifications.', 'error');
      } else {
        showToast('Notifications turned off', 'info');
      }
      return res;
    }

    const res = await pushNotifications.enableNotifications();
    if (res?.error) {
      showToast(res.error.message || 'Could not enable notifications.', 'error');
    } else {
      showToast('Notifications enabled');
    }
    return res;
  };

  const handleTestPush = async () => {
    const res = await pushNotifications.sendTest();
    if (res?.error) {
      showToast(res.error.message || 'Could not send test notification.', 'error');
    } else {
      showToast('Test notification sent');
    }
    return res;
  };

  const handleToggleReminderComplete = async (reminder) => {
    const result = await toggleComplete(reminder);
    if (result.error) {
      showToast('Could not update reminder.', 'error');
      return;
    }
    showToast(
      reminder.is_completed ? 'Restored' : 'Completed',
      reminder.is_completed ? 'info' : 'success'
    );
  };

  const handleToggleReminderPin = async (reminder) => {
    const result = await togglePin(reminder);
    if (result.error) {
      showToast('Could not update pin.', 'error');
      return;
    }
    showToast(reminder.is_pinned ? 'Unpinned' : 'Pinned', 'info');
  };

  const handleUpdateReminder = async (id, values) => {
    const result = await updateReminder(id, values);
    if (result.error) {
      showToast('Could not save reminder.', 'error');
      return result;
    }
    showToast('Saved');
    return result;
  };

  const handleDeleteReminder = async (reminder) => {
    const result = await deleteReminder(reminder.id);
    if (result.error) {
      showToast('Could not delete reminder.', 'error');
      return;
    }
    showToast('Removed', 'info');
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

  const handleUpdatePassword = async (newPassword) => {
    if (!onUpdatePassword) return { error: null };
    const result = await onUpdatePassword(newPassword);
    if (result?.error) {
      showToast(result.error.message || 'Could not save password.', 'error');
      return result;
    }
    showToast('Password saved');
    return result;
  };

  const handleUploadPhotos = async (files, caption) => {
    const result = await uploadPhotos(files, caption);
    if (result?.uploadedCount > 0) {
      showToast(
        result.uploadedCount === 1
          ? 'Photo added'
          : `${result.uploadedCount} photos added`
      );
    } else if (result?.error) {
      showToast(result.error.message || 'Could not upload photo.', 'error');
    }
    return result;
  };

  const handleDeletePhoto = async (photo) => {
    const result = await deletePhoto(photo);
    if (result?.error) {
      showToast('Could not remove photo.', 'error');
      return result;
    }
    showToast('Photo removed', 'info');
    return result;
  };

  const dataError = eventsError || remindersError;

  return (
    <>
      <div className="hub-canvas pb-safe-page min-h-screen transition-colors duration-200">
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
            onUpdatePassword={handleUpdatePassword}
            pushNotifications={pushNotifications}
            onTogglePush={handleTogglePush}
            onTestPush={handleTestPush}
            onSignOut={onSignOut}
          />

          {dataError && (
            <div
              role="alert"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-terracotta-200 bg-terracotta-50 px-4 py-3 text-[14px] text-terracotta-600 dark:border-terracotta-300/35 dark:bg-terracotta-300/15 dark:text-terracotta-200"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>We had trouble syncing some household items.</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  refetchEvents();
                  refetchReminders();
                }}
                className="focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-cream-50 px-3.5 py-1 text-xs font-medium text-terracotta-600 shadow-sm transition-colors hover:bg-cream-200 dark:bg-charcoal-800 dark:text-terracotta-200"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          <FamilyHeroBanner
            photos={photos}
            loading={photosLoading}
            setupRequired={photosSetupRequired}
            isVisible={isVisible}
            onOpenManage={() => setIsPhotosModalOpen(true)}
          />

          <main className="grid grid-cols-1 items-start gap-5 sm:gap-6 lg:grid-cols-12 lg:gap-7">
            <div className="lg:col-span-7">
              <Calendar
                events={events}
                membersById={membersById}
                currentUser={user}
                selectedDateKey={selectedDateKey}
                onSelectDate={setSelectedDateKey}
                onAddEvent={handleOpenAddEvent}
                onSelectEvent={setActiveEvent}
                loading={eventsLoading && !eventsLoaded}
              />
            </div>

            <div className="lg:col-span-5">
              <ReminderBoard
                activeReminders={activeReminders}
                completedReminders={completedReminders}
                archivedCount={archivedReminders.length}
                suggestions={reminderSuggestions}
                membersById={membersById}
                currentUser={user}
                loading={remindersLoading && !remindersLoaded}
                quickAddInputRef={quickAddInputRef}
                onAddReminder={handleAddReminder}
                onToggleComplete={handleToggleReminderComplete}
                onTogglePin={handleToggleReminderPin}
                onUpdateReminder={handleUpdateReminder}
                onDeleteReminder={handleDeleteReminder}
                onOpenArchived={() => setIsArchivedOpen(true)}
              />
            </div>
          </main>

          {/* Quiet, tucked-away Shopping List trigger at the very bottom */}
          <div className="mt-6 flex justify-center sm:mt-7">
            <button
              type="button"
              onClick={() => setIsShoppingOpen(true)}
              className="focus-ring inline-flex min-h-[44px] w-full max-w-sm items-center justify-between gap-3 rounded-2xl border border-cream-300/85 bg-cream-50/80 px-4 py-2.5 text-[14px] font-medium text-charcoal-600 shadow-card backdrop-blur-sm transition-all duration-150 hover:border-sage-300 hover:bg-cream-50 hover:text-charcoal-700 active:scale-[0.98] dark:border-charcoal-750/85 dark:bg-charcoal-800/80 dark:text-charcoal-200 dark:shadow-card-dark dark:hover:border-sage-350/45 dark:hover:text-charcoal-50"
            >
              <span className="inline-flex items-center gap-2.5">
                <ShoppingBag className="h-4 w-4 text-sage-500 dark:text-sage-350" />
                <span>Shopping List</span>
              </span>

              <span className="inline-flex items-center gap-1.5 text-[12.5px] text-charcoal-400 dark:text-charcoal-200/75">
                {shoppingPending.length > 0 && (
                  <span className="rounded-full bg-sage-100 px-2 py-0.5 text-[11.5px] font-semibold text-sage-600 dark:bg-sage-350/20 dark:text-sage-200">
                    {shoppingPending.length}
                  </span>
                )}
                <ChevronRight className="h-4 w-4 opacity-70" />
              </span>
            </button>
          </div>
        </div>
      </div>

      <MobileQuickAction
        hidden={
          !isVisible ||
          isEventModalOpen ||
          Boolean(activeEvent) ||
          isArchivedOpen ||
          isPhotosModalOpen ||
          isShoppingOpen
        }
        onAddEvent={() => handleOpenAddEvent(selectedDateKey)}
        onAddReminder={handleQuickAddReminderFocus}
      />

      <ShoppingListModal
        isOpen={isShoppingOpen}
        pendingItems={shoppingPending}
        collectedItems={shoppingCollected}
        suggestions={shoppingSuggestions}
        loading={shoppingLoading}
        setupRequired={shoppingSetupRequired}
        membersById={membersById}
        currentUser={user}
        onClose={() => setIsShoppingOpen(false)}
        onAddItem={handleAddShoppingItem}
        onToggleCollected={toggleShoppingCollected}
        onDeleteItem={deleteShoppingItem}
        onClearCollected={clearShoppingCollected}
      />

      <ManagePhotosModal
        isOpen={isPhotosModalOpen}
        photos={photos}
        uploading={photosUploading}
        setupRequired={photosSetupRequired}
        membersById={membersById}
        currentUser={user}
        onClose={() => setIsPhotosModalOpen(false)}
        onUpload={handleUploadPhotos}
        onDelete={handleDeletePhoto}
      />

      <ArchivedRemindersModal
        isOpen={isArchivedOpen}
        archivedReminders={archivedReminders}
        membersById={membersById}
        currentUser={user}
        onClose={() => setIsArchivedOpen(false)}
        onToggleComplete={handleToggleReminderComplete}
        onTogglePin={handleToggleReminderPin}
        onUpdateReminder={handleUpdateReminder}
        onDeleteReminder={handleDeleteReminder}
      />

      <EventDetailModal
        event={activeEvent}
        membersById={membersById}
        currentUser={user}
        onClose={() => setActiveEvent(null)}
        onEdit={handleOpenEditEvent}
        onDelete={handleDeleteEvent}
      />

      <AddEventModal
        isOpen={isEventModalOpen}
        initialDate={eventModalDate}
        editingEvent={editingEvent}
        suggestions={eventSuggestions}
        onClose={() => {
          setIsEventModalOpen(false);
          setEditingEvent(null);
        }}
        onSave={handleSaveEvent}
      />

      {isVisible && <ToastContainer toasts={toasts} onDismiss={dismissToast} />}
    </>
  );
}
