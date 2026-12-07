const MS_PER_DAY = 24 * 60 * 60 * 1000;

const pragueDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Prague" });

function pragueDayNumber(date: Date) {
    return Date.parse(pragueDate.format(date)) / MS_PER_DAY;
}

export function formatLastCooked(cookedAt: string, now: Date) {
    const daysAgo = pragueDayNumber(now) - pragueDayNumber(new Date(cookedAt));
    if (daysAgo <= 0) return "Naposledy vařeno dnes";
    if (daysAgo === 1) return "Naposledy vařeno včera";
    return `Naposledy vařeno před ${daysAgo} dny`;
}
