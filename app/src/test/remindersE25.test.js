import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  isValidReminderTime,
  normalizeReminderTime,
  sanitizeIcsText,
  buildStudyReminderIcs,
  shouldTriggerReminderNow,
  checkAndNotifyDueCards,
  REMINDER_LAST_SENT_KEY,
  DEFAULT_REMINDER_TIME,
} from '../lib/reminders/studyReminders';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('E25 — studyReminders (RF-E25-01)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('valida e normaliza horários HH:MM', () => {
    expect(isValidReminderTime('08:30')).toBe(true);
    expect(isValidReminderTime('23:59')).toBe(true);
    expect(isValidReminderTime('24:00')).toBe(false);
    expect(isValidReminderTime('8:30')).toBe(false);
    expect(normalizeReminderTime('invalido')).toBe(DEFAULT_REMINDER_TIME);
    expect(normalizeReminderTime('07:15')).toBe('07:15');
  });

  it('sanitiza texto RFC 5545 bloqueando injeção CRLF', () => {
    const clean = sanitizeIcsText('Revisão\r\nBEGIN:VALARM;teste,ok\\fim');
    expect(clean).not.toContain('\r');
    expect(clean).not.toContain('\n');
    expect(clean).toBe('Revisão BEGIN:VALARM\\;teste\\,ok\\\\fim');
  });

  it('gera arquivo .ics diário válido com RRULE:FREQ=DAILY', () => {
    const now = new Date(2026, 11, 30, 10, 0, 0);
    const ics = buildStudyReminderIcs({
      time: '19:30',
      title: 'Revisão\r\nInjetada',
      description: 'Teste; FSRS, notas',
      now,
    });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('RRULE:FREQ=DAILY');
    expect(ics).toContain('DTSTART:20261230T193000');
    expect(ics).toContain('SUMMARY:Revisão Injetada');
    expect(ics).toContain('DESCRIPTION:Teste\\; FSRS\\, notas');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('dispara notificação uma única vez por dia apenas quando dueCount > 0 e horário atingido', () => {
    const storage = createMemoryStorage();
    const notifyFn = vi.fn();
    const cfg = { enabled: true, time: '18:00' };
    const before = new Date(2026, 11, 30, 17, 59, 0);
    const after = new Date(2026, 11, 30, 18, 5, 0);

    expect(shouldTriggerReminderNow(cfg, before, '')).toBe(false);
    expect(checkAndNotifyDueCards({ dueCount: 0, config: cfg, now: after, storage, notifyFn })).toBe(false);
    expect(checkAndNotifyDueCards({ dueCount: 5, config: cfg, now: after, storage, notifyFn })).toBe(true);
    expect(notifyFn).toHaveBeenCalledTimes(1);
    expect(storage.getItem(REMINDER_LAST_SENT_KEY)).toBe('2026-12-30');
    expect(checkAndNotifyDueCards({ dueCount: 5, config: cfg, now: after, storage, notifyFn })).toBe(false);
  });
});
