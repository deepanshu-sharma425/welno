/** Validate both stored and incoming values before rendering them. */
export function isCoachNote(value: unknown): value is { summary: string; next: string[] } {
  if (!value || typeof value !== 'object') return false;
  const { summary, next } = value as Record<string, unknown>;
  return typeof summary === 'string' && !!summary.trim() && Array.isArray(next)
    && next.every((line) => typeof line === 'string' && !!line.trim());
}

export function validTarget(value: unknown) {
  if (!value || typeof value !== 'object') return null;
  const { kg, from } = value as Record<string, unknown>;
  return typeof kg === 'number' && Number.isFinite(kg) && kg > 0
    && typeof from === 'number' && Number.isFinite(from) && from > 0 ? { kg, from } : null;
}
