/**
 * Extracts a friendly first name from a Supabase Google auth user object.
 */
export function getDefaultNameFromUser(user) {
  if (!user) return '';
  const meta = user.user_metadata || {};
  const full =
    meta.given_name ||
    meta.full_name ||
    meta.name ||
    '';

  const trimmed = full.trim();
  if (trimmed) {
    return trimmed.split(/\s+/)[0];
  }

  if (user.email) {
    const prefix = user.email.split('@')[0] || '';
    const cleaned = prefix.replace(/[._-]+/g, ' ').trim();
    if (cleaned) {
      const first = cleaned.split(/\s+/)[0];
      return first.charAt(0).toUpperCase() + first.slice(1);
    }
  }

  return '';
}

/**
 * Resolves a record's created_by UUID into a friendly display badge descriptor.
 */
export function resolveCreator(createdBy, membersById = {}, currentUser = null) {
  if (!createdBy) return null;

  const isCurrentUser = Boolean(currentUser?.id && createdBy === currentUser.id);
  const member = membersById[createdBy];

  let name = member?.display_name?.trim() || '';
  if (!name && isCurrentUser) {
    name = getDefaultNameFromUser(currentUser) || 'You';
  }
  if (!name) {
    name = 'Partner';
  }

  const tone =
    member?.role === 'owner'
      ? 'sage'
      : member?.role === 'member'
      ? 'terracotta'
      : isCurrentUser
      ? 'sage'
      : 'terracotta';

  const initial = name.charAt(0).toUpperCase() || '?';

  return {
    name,
    initial,
    isCurrentUser,
    tone,
  };
}
