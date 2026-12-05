const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

function formatDate(value) {
  if (value instanceof Date) {
    const year = value.getFullYear()
    const month = String(value.getMonth() + 1).padStart(2, '0')
    const day = String(value.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  return String(value).slice(0, 10)
}

function formatTime(value) {
  if (value instanceof Date) {
    const hours = String(value.getHours()).padStart(2, '0')
    const minutes = String(value.getMinutes()).padStart(2, '0')
    return `${hours}:${minutes}`
  }

  return String(value).slice(0, 5)
}

function addDays(date, count) {
  const parsedDate = new Date(`${date}T00:00:00.000Z`)
  parsedDate.setUTCDate(parsedDate.getUTCDate() + count)
  return parsedDate.toISOString().slice(0, 10)
}

function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const parsedDate = new Date(`${value}T00:00:00.000Z`)
  return (
    Number.isFinite(parsedDate.getTime()) &&
    parsedDate.getUTCFullYear() >= 1000 &&
    parsedDate.toISOString().slice(0, 10) === value
  )
}

function getWeekday(date) {
  return WEEKDAYS[new Date(`${date}T00:00:00.000Z`).getUTCDay()]
}

function parseTimings(value) {
  return typeof value === 'string' ? JSON.parse(value) : value
}

function minutesSinceMidnight(time) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function getScheduleTimes(timings) {
  const start = minutesSinceMidnight(timings.start)
  const end = minutesSinceMidnight(timings.end)
  const lunch = timings.lunch
    ? timings.lunch.map(minutesSinceMidnight)
    : null
  const slots = []

  for (
    let slotStart = start;
    slotStart + timings.slotMinutes <= end;
    slotStart += timings.slotMinutes
  ) {
    const slotEnd = slotStart + timings.slotMinutes

    if (lunch && slotStart < lunch[1] && slotEnd > lunch[0]) {
      continue
    }

    const hours = String(Math.floor(slotStart / 60)).padStart(2, '0')
    const minutes = String(slotStart % 60).padStart(2, '0')
    slots.push(`${hours}:${minutes}`)
  }

  return slots
}

function isWorkingDay(timings, date) {
  return timings.days.includes(getWeekday(date))
}

function getSlotsForDate(timings, date, bookedTimes = new Set(), currentTime) {
  if (!isWorkingDay(timings, date)) {
    return []
  }

  const booked =
    bookedTimes instanceof Set ? bookedTimes : new Set(bookedTimes)

  return getScheduleTimes(timings)
    .filter((time) => !currentTime || time > currentTime)
    .map((time) => ({
      time,
      available: !booked.has(time),
    }))
}

function daysInMonth(month) {
  const [year, monthNumber] = month.split('-').map(Number)
  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
}

function dateInMonth(month, day) {
  return `${month}-${String(day).padStart(2, '0')}`
}

module.exports = {
  addDays,
  dateInMonth,
  daysInMonth,
  formatDate,
  formatTime,
  getScheduleTimes,
  getSlotsForDate,
  getWeekday,
  isCalendarDate,
  isWorkingDay,
  parseTimings,
}
