/**
 * Lembretes reais de estudo (RF-E25-01):
 * - Persistência segura em localStorage (nexomente_notif_study, nexomente_notif_time, nexomente_notif_last_sent)
 * - Geração de calendário recorrente .ics (RFC 5545) sanitizada contra CRLF injection
 * - Disparo via Notification API (apenas com app aberto, permissão concedida, cards pendentes e 1x/dia)
 */

export const REMINDER_ENABLED_KEY = 'nexomente_notif_study';
export const REMINDER_TIME_KEY = 'nexomente_notif_time';
export const REMINDER_LAST_SENT_KEY = 'nexomente_notif_last_sent';
export const DEFAULT_REMINDER_TIME = '20:00';

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidReminderTime(value) {
  return typeof value === 'string' && TIME_PATTERN.test(value.trim());
}

export function normalizeReminderTime(value) {
  if (isValidReminderTime(value)) {
    return value.trim();
  }
  return DEFAULT_REMINDER_TIME;
}

export function getReminderConfig(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) {
    return { enabled: false, time: DEFAULT_REMINDER_TIME, lastSentDate: '' };
  }
  const enabled = storage.getItem(REMINDER_ENABLED_KEY) === 'true';
  const time = normalizeReminderTime(storage.getItem(REMINDER_TIME_KEY));
  const lastSentDate = storage.getItem(REMINDER_LAST_SENT_KEY) || '';
  return { enabled, time, lastSentDate };
}

export function saveReminderConfig(
  { enabled, time },
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  const safeEnabled = Boolean(enabled);
  const safeTime = normalizeReminderTime(time);
  if (storage) {
    storage.setItem(REMINDER_ENABLED_KEY, String(safeEnabled));
    storage.setItem(REMINDER_TIME_KEY, safeTime);
  }
  return { enabled: safeEnabled, time: safeTime };
}

export function getLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sanitizeIcsText(raw) {
  return String(raw ?? '')
    .split('')
    .map((ch) => {
      const code = ch.charCodeAt(0);
      return code < 32 || code === 127 ? ' ' : ch;
    })
    .join('')
    .replace(/\s+/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .trim();
}

function formatIcsLocalDateTime(date, hours, minutes) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}00`;
}

function formatIcsUtcStamp(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}${ss}Z`;
}

export function buildStudyReminderIcs({
  time = DEFAULT_REMINDER_TIME,
  title = 'NexoMente — Revisão Diária',
  description = 'Hora da sua revisão espaçada (FSRS) e leitura de notas no NexoMente.',
  durationMinutes = 15,
  now = new Date(),
} = {}) {
  const safeTime = normalizeReminderTime(time);
  const [hh, mm] = safeTime.split(':').map((n) => parseInt(n, 10));
  const safeDuration = Math.min(Math.max(5, Number(durationMinutes) || 15), 180);

  const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0);
  if (startDate.getTime() <= now.getTime()) {
    startDate.setDate(startDate.getDate() + 1);
  }
  const endDate = new Date(startDate.getTime() + safeDuration * 60000);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NexoMente//Study Reminder//PT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:nexomente-daily-review-${startDate.getTime()}@nexomente.local`,
    `DTSTAMP:${formatIcsUtcStamp(now)}`,
    `DTSTART:${formatIcsLocalDateTime(startDate, startDate.getHours(), startDate.getMinutes())}`,
    `DTEND:${formatIcsLocalDateTime(endDate, endDate.getHours(), endDate.getMinutes())}`,
    'RRULE:FREQ=DAILY',
    `SUMMARY:${sanitizeIcsText(title)}`,
    `DESCRIPTION:${sanitizeIcsText(description)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${sanitizeIcsText(title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadStudyReminderIcs(options = {}) {
  const content = buildStudyReminderIcs(options);
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof Blob === 'undefined') {
    return content;
  }
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'nexomente-lembrete-estudo.ics';
  a.click();
  URL.revokeObjectURL(url);
  return content;
}

export function shouldTriggerReminderNow(config, now = new Date(), lastSentDate = '') {
  if (!config?.enabled) return false;
  const todayKey = getLocalDateKey(now);
  if (lastSentDate === todayKey) return false;
  const safeTime = normalizeReminderTime(config.time);
  const [targetH, targetM] = safeTime.split(':').map((n) => parseInt(n, 10));
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = targetH * 60 + targetM;
  return currentMinutes >= targetMinutes;
}

export function getNotificationPermissionStatus() {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported';
  }
  return window.Notification.permission || 'default';
}

export async function requestNotificationPermission() {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported';
  }
  if (window.Notification.permission === 'granted' || window.Notification.permission === 'denied') {
    return window.Notification.permission;
  }
  if (typeof window.Notification.requestPermission === 'function') {
    try {
      return await window.Notification.requestPermission();
    } catch {
      return 'denied';
    }
  }
  return 'default';
}

export function checkAndNotifyDueCards({
  dueCount = 0,
  config = getReminderConfig(),
  now = new Date(),
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
  notifyFn = null,
  title = 'NexoMente — Revisões Pendentes',
  bodyBuilder = (count) => `Você tem ${count} flashcard(s) aguardando revisão hoje.`,
} = {}) {
  const safeCount = Math.max(0, Number(dueCount) || 0);
  if (safeCount === 0) return false;

  const lastSent = storage ? storage.getItem(REMINDER_LAST_SENT_KEY) || '' : config?.lastSentDate || '';
  if (!shouldTriggerReminderNow(config, now, lastSent)) return false;

  const body = bodyBuilder(safeCount);
  let sent = false;

  if (typeof notifyFn === 'function') {
    notifyFn({ title, body, dueCount: safeCount });
    sent = true;
  } else if (
    typeof window !== 'undefined' &&
    typeof window.Notification !== 'undefined' &&
    window.Notification.permission === 'granted'
  ) {
    try {
      new window.Notification(title, { body, tag: 'nexomente-daily-reminder' });
      sent = true;
    } catch {
      sent = false;
    }
  }

  if (sent && storage) {
    storage.setItem(REMINDER_LAST_SENT_KEY, getLocalDateKey(now));
  }
  return sent;
}
