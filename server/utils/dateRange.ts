/**
 * Parses a date string into UTC day boundaries [dayStart, dayEnd).
 * Returns null if the input is not a valid date.
 */
export function parseUtcDayRange(input: string): { dayStart: Date; dayEnd: Date } | null {
    const parsed = new Date(input);
    if (Number.isNaN(parsed.getTime())) {
        return null;
    }
    const dayStart = new Date(
        Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
    );
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    return { dayStart, dayEnd };
}

/**
 * Escapes special regular expression characters in user-supplied search strings.
 */
export function escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
