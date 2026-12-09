const MS_PER_DAY = 24 * 60 * 60 * 1000;

const pragueDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" });

function pragueDayNumber(date: Date) {
    return Date.parse(pragueDate.format(date)) / MS_PER_DAY;
}

const pragueDayMonthYear = new Intl.DateTimeFormat("cs-CZ", {
    timeZone: "Europe/Prague",
    day: "numeric",
    month: "numeric",
    year: "numeric",
});

export function formatPragueDate(isoDate: string) {
    return pragueDayMonthYear.format(new Date(isoDate));
}

export function formatLastCooked(cookedAt: string, now: Date) {
    const daysAgo = pragueDayNumber(now) - pragueDayNumber(new Date(cookedAt));
    if (daysAgo <= 0) return "Naposledy vařeno dnes";
    if (daysAgo === 1) return "Naposledy vařeno včera";
    return `Naposledy vařeno před ${daysAgo} dny`;
}

const pragueDayMonth = new Intl.DateTimeFormat("cs-CZ", {
    timeZone: "Europe/Prague",
    day: "numeric",
    month: "numeric",
});
const pragueYear = new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", year: "numeric" });

export function formatCookedDay(cookedAt: string, now: Date) {
    const cookedDate = new Date(cookedAt);
    const daysAgo = pragueDayNumber(now) - pragueDayNumber(cookedDate);
    if (daysAgo <= 0) return "dnes";
    if (daysAgo === 1) return "včera";
    if (pragueYear.format(cookedDate) !== pragueYear.format(now)) return formatPragueDate(cookedAt);
    return pragueDayMonth.format(cookedDate);
}

const PRAGUE_UTC_OFFSETS_HOURS_LARGEST_FIRST = [2, 1];

export function startOfPragueDayDaysAgo(now: Date, days: number) {
    const targetDate = pragueDate.format(new Date(Date.parse(pragueDate.format(now)) - days * MS_PER_DAY));
    for (const offsetHours of PRAGUE_UTC_OFFSETS_HOURS_LARGEST_FIRST) {
        const candidate = new Date(Date.parse(targetDate) - offsetHours * 60 * 60 * 1000);
        if (pragueDate.format(candidate) === targetDate) return candidate;
    }
    throw new Error(`No Prague midnight found for ${targetDate}`);
}
