type Deadline = { due_date: string | null; due_at: string | null; timezone: string }

// The next local date may begin 23 or 25 hours after the current one.
// Find its first second in UTC instead of assuming a fixed offset or day length.
function lastMillisecond(date: string, calendar: Intl.DateTimeFormat) {
  const midnight = Date.parse(date + 'T00:00:00Z') / 1000
  let low = midnight,
    high = midnight + 2 * 86400
  while (high - low > 1) {
    const middle = Math.floor((high + low) / 2)
    if (calendar.format(middle * 1000) > date) high = middle
    else low = middle
  }
  return high * 1000 - 1
}

export function orderDeadlines<T extends Deadline>(rows: T[]): T[] {
  const calendars = new Map<string, Intl.DateTimeFormat>()
  const dates = new Map<string, number>()
  function timestamp(row: T) {
    if (row.due_at) return Date.parse(row.due_at)
    if (!row.due_date) return Infinity
    const key = row.timezone + '/' + row.due_date
    const cached = dates.get(key)
    if (cached !== undefined) return cached
    const calendar = calendars.get(row.timezone) ?? new Intl.DateTimeFormat('sv-SE', { timeZone: row.timezone })
    calendars.set(row.timezone, calendar)
    const end = lastMillisecond(row.due_date, calendar)
    dates.set(key, end)
    return end
  }
  return rows
    .map((row) => ({ row, at: timestamp(row) }))
    .sort((a, b) => a.at - b.at)
    .map((item) => item.row)
}
