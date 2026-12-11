const DATE = /(\d{4})\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})\s*日?(?:[T\s]*(\d{1,2}):(\d{2}))?/;

// Publication time as pages print it ("2026年1月2日 09:30", "2026-01-02"),
// as "YYYY-MM-DD" with " HH:mm" when the page gives one. The page's own clock
// is kept: pages do not say which time zone they mean. Other wordings
// ("January 2, 2026") go through the JavaScript date parser; relative ones
// ("yesterday") are unknown and give ''.
export function normalizePublished(value = '') {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  const match = DATE.exec(text);

  if (match) {
    const [, year, month, day, hour, minute] = match;
    const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    return hour ? `${date} ${hour.padStart(2, '0')}:${minute}` : date;
  }

  if (!/\b\d{4}\b/.test(text)) {
    return '';
  }

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }

  return [
    parsed.getFullYear(),
    String(parsed.getMonth() + 1).padStart(2, '0'),
    String(parsed.getDate()).padStart(2, '0')
  ].join('-');
}
