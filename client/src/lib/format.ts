/**
 * Returns today's (or the given Date's) YYYY-MM-DD string in the user's local timezone.
 */
export function getLocalDateString(date: Date = new Date()): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

/**
 * Formats a YYYY-MM-DD or ISO date string without UTC-to-local day shifts.
 */
export function formatBookingDate(
    dateInput: string | undefined | null,
    options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }
): string {
    if (!dateInput) return "-";
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateInput);
    if (match) {
        const [, y, m, d] = match;
        const localDate = new Date(Number(y), Number(m) - 1, Number(d));
        return localDate.toLocaleDateString("en-US", options);
    }
    const parsed = new Date(dateInput);
    if (Number.isNaN(parsed.getTime())) return dateInput;
    return parsed.toLocaleDateString("en-US", options);
}

/**
 * Formats a 24-hour HH:MM slot string into 12-hour AM/PM display format.
 */
export function formatTimeSlot(timeStr: string | undefined | null): string {
    if (!timeStr) return "-";
    const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
    if (!match) return timeStr;
    const hour24 = Number(match[1]);
    const minute = match[2];
    if (Number.isNaN(hour24) || hour24 < 0 || hour24 > 23) return timeStr;
    const period = hour24 >= 12 ? "PM" : "AM";
    const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
    return `${hour12}:${minute} ${period}`;
}
