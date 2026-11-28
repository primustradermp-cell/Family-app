import { readCachedJson, writeCachedJson } from './instantCache';

const MAX_SUGGESTIONS = 200;

function storageKey(householdId, scope) {
  return `suggestions:${householdId}:${scope}`;
}

function normalizeEntry(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ');
}

function dedupeEntries(entries) {
  const seen = new Set();
  const result = [];

  for (const raw of entries) {
    const clean = normalizeEntry(raw);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= MAX_SUGGESTIONS) break;
  }

  return result;
}

/**
 * Reads persisted suggestion history for a household & scope
 * ('shopping' | 'reminders' | 'events').
 * Stored via instantCache so it stays household-scoped and clears on sign-out.
 */
export function readSuggestionHistory(householdId, scope) {
  if (!householdId || !scope) return [];
  const stored = readCachedJson(storageKey(householdId, scope));
  if (!Array.isArray(stored)) return [];
  return dedupeEntries(stored);
}

/**
 * Prepends one or more entries into persistent history (most recent first,
 * case-insensitive deduplicated) and returns the updated list.
 */
export function recordSuggestions(householdId, scope, entries) {
  if (!householdId || !scope) return [];
  const incoming = Array.isArray(entries) ? entries : [entries];
  const cleanedIncoming = incoming.map(normalizeEntry).filter(Boolean);
  if (cleanedIncoming.length === 0) {
    return readSuggestionHistory(householdId, scope);
  }

  const existing = readSuggestionHistory(householdId, scope);
  const merged = dedupeEntries([...cleanedIncoming, ...existing]);
  writeCachedJson(storageKey(householdId, scope), merged);
  return merged;
}

/**
 * Combines live synced items with persisted history so items added by either
 * household member AND items that later cleared/archived remain suggestible.
 */
export function mergeSuggestionPool(liveEntries = [], historyEntries = []) {
  return dedupeEntries([...liveEntries, ...historyEntries]);
}

/**
 * Filters and ranks suggestions for a typed query:
 *  1. Prefix matches first (e.g. "mi" -> "Milk")
 *  2. Word-boundary matches next (e.g. "le" -> "Swimming lessons")
 *  3. Substring matches last
 * Excludes exact matches (already fully typed) and optional excluded values.
 */
export function filterSuggestions(
  pool,
  query,
  { limit = 5, excludeExact = true, excludeValues = [] } = {}
) {
  const q = normalizeEntry(query).toLowerCase();
  if (!q || !Array.isArray(pool) || pool.length === 0) return [];

  const excludeSet = new Set(
    excludeValues.map((v) => normalizeEntry(v).toLowerCase()).filter(Boolean)
  );

  const prefixMatches = [];
  const wordMatches = [];
  const substringMatches = [];

  for (const item of pool) {
    const clean = normalizeEntry(item);
    if (!clean) continue;
    const lower = clean.toLowerCase();

    if (excludeExact && lower === q) continue;
    if (excludeSet.has(lower)) continue;

    if (lower.startsWith(q)) {
      prefixMatches.push(clean);
    } else {
      const idx = lower.indexOf(q);
      if (idx === -1) continue;
      const prevChar = lower[idx - 1];
      if (prevChar === ' ' || prevChar === '-' || prevChar === '/') {
        wordMatches.push(clean);
      } else {
        substringMatches.push(clean);
      }
    }
  }

  return [...prefixMatches, ...wordMatches, ...substringMatches].slice(0, limit);
}
