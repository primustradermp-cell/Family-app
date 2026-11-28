import { useState } from 'react';
import { Calendar, Check, Pencil, Pin, Trash2, X } from 'lucide-react';
import { CATEGORIES, getCategory } from '../lib/categories';
import { formatDueDate, formatShortTimestamp } from '../lib/dates';

export function ReminderItem({
  reminder,
  onToggleComplete,
  onTogglePin,
  onUpdate,
  onDelete,
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(reminder.title);
  const [editCategory, setEditCategory] = useState(reminder.category || '');
  const [editDueDate, setEditDueDate] = useState(reminder.due_date || '');
  const [savingEdit, setSavingEdit] = useState(false);

  const category = getCategory(reminder.category);
  const dueInfo = formatDueDate(reminder.due_date);
  const createdShort = formatShortTimestamp(reminder.created_at);

  const startEditing = () => {
    setEditTitle(reminder.title);
    setEditCategory(reminder.category || '');
    setEditDueDate(reminder.due_date || '');
    setConfirmingDelete(false);
    setEditing(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editTitle.trim() || savingEdit) return;
    setSavingEdit(true);
    const result = await onUpdate(reminder.id, {
      title: editTitle.trim(),
      category: editCategory || null,
      due_date: editDueDate || null,
    });
    setSavingEdit(false);
    if (!result?.error) {
      setEditing(false);
    }
  };

  if (editing) {
    return (
      <form
        onSubmit={handleSaveEdit}
        className="animate-fade-in space-y-3 rounded-2xl border border-sage-300 bg-white p-3.5 shadow-sm dark:border-sage-500/40 dark:bg-charcoal-850"
      >
        <input
          type="text"
          value={editTitle}
          onChange={(e) => setEditTitle(e.target.value)}
          maxLength={180}
          autoFocus
          aria-label="Edit reminder title"
          className="focus-ring w-full rounded-xl border border-cream-300 bg-cream-50 px-3 py-2 text-sm text-charcoal-700 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-charcoal-50"
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-cream-50 px-2.5 py-1.5 dark:border-charcoal-700 dark:bg-charcoal-800">
            <Calendar className="h-3.5 w-3.5 text-charcoal-400" />
            <input
              type="date"
              value={editDueDate}
              onChange={(e) => setEditDueDate(e.target.value)}
              aria-label="Edit due date"
              className="bg-transparent text-xs text-charcoal-700 focus:outline-none dark:text-charcoal-50"
            />
            {editDueDate && (
              <button
                type="button"
                onClick={() => setEditDueDate('')}
                aria-label="Clear due date"
                className="text-charcoal-400 hover:text-charcoal-700 dark:hover:text-charcoal-50"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {CATEGORIES.map((cat) => {
            const active = editCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setEditCategory(active ? '' : cat.id)}
                className={`focus-ring inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? cat.chipActive
                    : 'border-cream-300 bg-cream-50 text-charcoal-600 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-charcoal-200'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-white' : cat.dot}`} />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={savingEdit}
            onClick={() => setEditing(false)}
            className="focus-ring rounded-full px-3 py-1.5 text-xs font-medium text-charcoal-500 hover:bg-cream-200 dark:text-charcoal-200 dark:hover:bg-charcoal-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!editTitle.trim() || savingEdit}
            className="focus-ring rounded-full bg-sage-400 px-4 py-1.5 text-xs font-medium text-white hover:bg-sage-500 disabled:opacity-50 dark:bg-sage-500 dark:hover:bg-sage-400"
          >
            {savingEdit ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div
      className={`group relative flex items-start gap-3 rounded-2xl border p-3.5 transition-all duration-200 ${
        reminder.is_completed
          ? 'border-cream-300/60 bg-sage-50/45 opacity-80 dark:border-charcoal-700/40 dark:bg-charcoal-850/40'
          : reminder.is_pinned
          ? 'border-terracotta-200/70 bg-terracotta-50/35 hover:border-terracotta-200 hover:bg-white hover:shadow-card dark:border-terracotta-400/25 dark:bg-terracotta-400/[0.06] dark:hover:bg-charcoal-850'
          : 'border-cream-300/90 bg-cream-50/70 hover:border-sage-200 hover:bg-white hover:shadow-card dark:border-charcoal-700/60 dark:bg-charcoal-850/80 dark:hover:border-sage-500/35 dark:hover:bg-charcoal-800'
      }`}
    >
      {/* Tactile completion checkbox with comfortable touch hit area */}
      <button
        type="button"
        onClick={() => onToggleComplete(reminder)}
        aria-label={
          reminder.is_completed
            ? `Mark "${reminder.title}" as not completed`
            : `Mark "${reminder.title}" as completed`
        }
        aria-pressed={reminder.is_completed}
        className="focus-ring -ml-1 -mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90"
      >
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-full border-[1.75px] transition-all duration-200 ${
            reminder.is_completed
              ? 'animate-pop-check border-sage-400 bg-sage-400 text-white dark:border-sage-400 dark:bg-sage-500'
              : 'border-charcoal-400/60 bg-white group-hover:border-sage-400 dark:border-charcoal-400/50 dark:bg-charcoal-800'
          }`}
        >
          {reminder.is_completed && <Check className="h-3 w-3" strokeWidth={3} />}
        </span>
      </button>

      {/* Main content */}
      <div className="min-w-0 flex-1 pt-0.5">
        <p
          className={`text-[15px] leading-snug transition-colors duration-200 ${
            reminder.is_completed
              ? 'text-sage-600/80 line-through decoration-sage-400/70 dark:text-sage-300/70'
              : 'font-medium text-charcoal-700 dark:text-charcoal-50'
          }`}
        >
          {reminder.title}
        </p>

        {/* Compact meta row */}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
          {reminder.is_pinned && !reminder.is_completed && (
            <span className="inline-flex items-center gap-1 font-medium text-terracotta-600 dark:text-terracotta-200">
              <Pin className="h-3 w-3 fill-current" />
              <span>Pinned</span>
            </span>
          )}

          {category && (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium ${category.badge}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${category.dot}`} />
              <span>{category.label}</span>
            </span>
          )}

          {dueInfo ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                reminder.is_completed
                  ? 'text-charcoal-400'
                  : dueInfo.isOverdue
                  ? 'bg-terracotta-100/80 text-terracotta-600 dark:bg-terracotta-400/20 dark:text-terracotta-200'
                  : dueInfo.isToday
                  ? 'bg-sage-100 text-sage-600 dark:bg-sage-500/20 dark:text-sage-300'
                  : 'text-charcoal-500 dark:text-charcoal-200'
              }`}
            >
              <Calendar className="h-3 w-3" />
              <span>{dueInfo.label}</span>
            </span>
          ) : (
            createdShort && (
              <span className="text-charcoal-400">Added {createdShort}</span>
            )
          )}
        </div>
      </div>

      {/* Compact action buttons */}
      <div className="flex shrink-0 items-center gap-0.5">
        {confirmingDelete ? (
          <div className="animate-fade-in flex items-center gap-1">
            <button
              type="button"
              onClick={() => onDelete(reminder)}
              className="focus-ring rounded-full bg-terracotta-500 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-terracotta-600"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              aria-label="Cancel delete"
              className="focus-ring inline-flex h-7 w-7 items-center justify-center rounded-full text-charcoal-400 hover:bg-cream-200 hover:text-charcoal-700 dark:hover:bg-charcoal-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <>
            {!reminder.is_completed && (
              <>
                <button
                  type="button"
                  onClick={() => onTogglePin(reminder)}
                  aria-label={reminder.is_pinned ? 'Unpin reminder' : 'Pin reminder to top'}
                  title={reminder.is_pinned ? 'Unpin' : 'Pin to top'}
                  className={`focus-ring inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    reminder.is_pinned
                      ? 'text-terracotta-500 hover:bg-terracotta-100/70 dark:text-terracotta-200 dark:hover:bg-terracotta-400/20'
                      : 'text-charcoal-400 hover:bg-cream-200 hover:text-charcoal-700 dark:hover:bg-charcoal-700 dark:hover:text-charcoal-50'
                  }`}
                >
                  <Pin
                    className={`h-3.5 w-3.5 ${reminder.is_pinned ? 'fill-current' : ''}`}
                  />
                </button>

                <button
                  type="button"
                  onClick={startEditing}
                  aria-label={`Edit "${reminder.title}"`}
                  title="Edit"
                  className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-full text-charcoal-400 transition-colors hover:bg-cream-200 hover:text-charcoal-700 dark:hover:bg-charcoal-700 dark:hover:text-charcoal-50"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              aria-label={`Delete "${reminder.title}"`}
              title="Delete"
              className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-full text-charcoal-400 transition-colors hover:bg-terracotta-50 hover:text-terracotta-600 dark:hover:bg-terracotta-400/15 dark:hover:text-terracotta-200"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
