import PropTypes from 'prop-types';
import { useMemo, useRef, useEffect, useState, forwardRef } from 'react';
import {
  format, subMonths, startOfMonth, addMonths,
  addDays, isToday, getDay, getDaysInMonth,
} from 'date-fns';
import { ptBR, enUS, es } from 'date-fns/locale';
import { useTranslation } from '../../lib/i18n';
import { heatLevel, buildCountMap, HEAT_LEVELS } from '../../lib/dashboardMetrics';

const CELL = 13;
const GAP = 2;
const MONTH_GAP = CELL + GAP;
const DATE_LOCALES = { 'pt-BR': ptBR, 'en-US': enUS, 'es-ES': es };

const LEVEL_ALPHA = [0, 0.28, 0.5, 0.75, 1];

function levelBackground(level) {
  if (level === 0) return 'rgb(var(--nx-overlay-rgb) / 0.55)';
  return `rgb(var(--nx-secondary-rgb) / ${LEVEL_ALPHA[level]})`;
}

function weekdayMon(date) {
  const d = getDay(date);
  return d === 0 ? 6 : d - 1;
}

function buildMonthColumns(mStart) {
  const daysInMonth = getDaysInMonth(mStart);
  const startOffset = weekdayMon(mStart);
  const totalCols = Math.ceil((startOffset + daysInMonth) / 7);
  const columns = [];
  for (let c = 0; c < totalCols; c++) {
    const col = [];
    for (let r = 0; r < 7; r++) {
      const dayIdx = c * 7 + r - startOffset;
      col.push(dayIdx >= 0 && dayIdx < daysInMonth ? addDays(mStart, dayIdx) : null);
    }
    columns.push(col);
  }
  return columns;
}

function DayCell({ day, todayStart, countMap, focusLevel, dateLocale, label, onShow, onHide }) {
  const key = format(day, 'yyyy-MM-dd');
  const count = countMap[key] || 0;
  const level = heatLevel(count);
  const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const future = dayStart > todayStart;
  const today = isToday(day);
  const dimmed = focusLevel !== null && !future && level !== focusLevel;
  const text = `${format(day, 'PPP', { locale: dateLocale })}: ${label(count)}`;

  const show = (e) => {
    if (!future) onShow(e.currentTarget, text);
  };

  return (
    <div
      role="img"
      aria-label={text}
      tabIndex={count > 0 && !future ? 0 : -1}
      onMouseEnter={show}
      onFocus={show}
      onMouseLeave={onHide}
      onBlur={onHide}
      style={{
        width: CELL,
        height: CELL,
        borderRadius: 3,
        flexShrink: 0,
        background: levelBackground(future ? 0 : level),
        border: today
          ? '1px solid rgb(var(--nx-primary-rgb))'
          : '1px solid rgb(var(--nx-border-rgb) / 0.45)',
        opacity: future ? 0.4 : dimmed ? 0.25 : 1,
        transition: 'opacity 140ms ease-out',
        cursor: count > 0 ? 'pointer' : 'default',
      }}
    />
  );
}

DayCell.propTypes = {
  day: PropTypes.instanceOf(Date).isRequired,
  todayStart: PropTypes.instanceOf(Date).isRequired,
  countMap: PropTypes.object.isRequired,
  focusLevel: PropTypes.number,
  dateLocale: PropTypes.object.isRequired,
  label: PropTypes.func.isRequired,
  onShow: PropTypes.func.isRequired,
  onHide: PropTypes.func.isRequired,
};

const MonthView = forwardRef(function MonthView(
  { monthDate, todayStart, countMap, focusLevel, dateLocale, label, onShow, onHide },
  ref
) {
  const columns = buildMonthColumns(startOfMonth(monthDate));
  const cellWidth = CELL + GAP;

  return (
    <div ref={ref} className="flex flex-col" style={{ marginRight: MONTH_GAP }}>
      <div style={{ height: 16, width: columns.length * cellWidth, marginBottom: 4 }}>
        <span className="text-[9px] font-mono text-nx-dim capitalize">
          {format(monthDate, "MMM ''yy", { locale: dateLocale })}
        </span>
      </div>
      <div className="flex" style={{ gap: GAP }}>
        {columns.map((col, ci) => (
          <div key={ci} className="flex flex-col" style={{ gap: GAP }}>
            {col.map((day, ri) =>
              day ? (
                <DayCell
                  key={ri}
                  day={day}
                  todayStart={todayStart}
                  countMap={countMap}
                  focusLevel={focusLevel}
                  dateLocale={dateLocale}
                  label={label}
                  onShow={onShow}
                  onHide={onHide}
                />
              ) : (
                <div key={ri} style={{ width: CELL, height: CELL, flexShrink: 0 }} />
              )
            )}
          </div>
        ))}
      </div>
    </div>
  );
});

MonthView.propTypes = {
  monthDate: PropTypes.instanceOf(Date).isRequired,
  todayStart: PropTypes.instanceOf(Date).isRequired,
  countMap: PropTypes.object.isRequired,
  focusLevel: PropTypes.number,
  dateLocale: PropTypes.object.isRequired,
  label: PropTypes.func.isRequired,
  onShow: PropTypes.func.isRequired,
  onHide: PropTypes.func.isRequired,
};

export default function ActivityHeatmap({ sessoes }) {
  const { t, locale } = useTranslation();
  const dateLocale = DATE_LOCALES[locale] || ptBR;
  const today = useMemo(() => new Date(), []);
  const todayStart = useMemo(
    () => new Date(today.getFullYear(), today.getMonth(), today.getDate()),
    [today]
  );
  const scrollRef = useRef(null);
  const wrapperRef = useRef(null);
  const currentMonthRef = useRef(null);
  const [focusLevel, setFocusLevel] = useState(null);
  const [tip, setTip] = useState(null);

  const countMap = useMemo(() => buildCountMap(sessoes), [sessoes]);

  const months = useMemo(() => {
    const base = new Date();
    const arr = [];
    for (let i = 5; i >= 1; i--) arr.push(addMonths(base, i));
    for (let i = 0; i <= 12; i++) arr.push(subMonths(base, i));
    return arr;
  }, []);

  useEffect(() => {
    if (!scrollRef.current || !currentMonthRef.current) return;
    const container = scrollRef.current;
    const monthEl = currentMonthRef.current;
    container.scrollLeft = monthEl.offsetLeft - container.offsetWidth / 2 + monthEl.offsetWidth / 2;
  }, []);

  const stats = useMemo(() => {
    const from = subMonths(today, 12);
    const activeDays = Object.keys(countMap).filter((k) => {
      const d = new Date(k + 'T00:00:00');
      return d >= from && d <= today;
    }).length;
    return { totalSessions: (sessoes || []).length, activeDays };
  }, [sessoes, countMap, today]);

  const weekdayLabels = useMemo(() => {
    const monday = addDays(todayStart, -weekdayMon(todayStart));
    return Array.from({ length: 7 }, (_, i) =>
      format(addDays(monday, i), 'EEEEE', { locale: dateLocale }).toUpperCase()
    );
  }, [todayStart, dateLocale]);

  const label = (count) =>
    count > 0
      ? t('heatmap.sessionsCount', '{count} sessão(ões)', { count })
      : t('heatmap.noActivity', 'Sem atividade');

  const showTip = (el, text) => {
    const wrap = wrapperRef.current;
    if (!wrap) return;
    const a = el.getBoundingClientRect();
    const b = wrap.getBoundingClientRect();
    setTip({ text, left: a.left - b.left + a.width / 2, top: a.top - b.top });
  };

  const scroll = (dir) => {
    scrollRef.current?.scrollBy({ left: dir * 400, behavior: 'smooth' });
  };

  const currentMonthKey = format(today, 'yyyy-MM');
  const levels = Array.from({ length: HEAT_LEVELS }, (_, i) => i);

  return (
    <div ref={wrapperRef} className="relative">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="text-[11px] font-mono text-nx-dim">
          {t('heatmap.summary', '{sessions} sessões em {days} dias', {
            sessions: stats.totalSessions,
            days: stats.activeDays,
          })}
        </p>
        <div
          className="flex items-center gap-1.5"
          onMouseLeave={() => setFocusLevel(null)}
          role="group"
          aria-label={t('heatmap.legend', 'Legenda de intensidade')}
        >
          <span className="text-[9px] font-mono text-nx-dim">{t('heatmap.less', 'Menos')}</span>
          {levels.map((lv) => (
            <button
              key={lv}
              type="button"
              aria-label={`${t('heatmap.level', 'Nível')} ${lv}`}
              onMouseEnter={() => setFocusLevel(lv)}
              onFocus={() => setFocusLevel(lv)}
              onBlur={() => setFocusLevel(null)}
              className="cursor-pointer"
              style={{
                width: 11,
                height: 11,
                borderRadius: 3,
                background: levelBackground(lv),
                border: '1px solid rgb(var(--nx-border-rgb) / 0.55)',
                padding: 0,
              }}
            />
          ))}
          <span className="text-[9px] font-mono text-nx-dim">{t('heatmap.more', 'Mais')}</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => scroll(-1)}
          aria-label={t('heatmap.prev', 'Meses anteriores')}
          className="w-6 h-6 shrink-0 flex items-center justify-center rounded border border-nx-border text-nx-dim hover:text-nx-bright transition-colors cursor-pointer"
        >
          ‹
        </button>

        <div ref={scrollRef} className="flex overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
          <div className="flex" style={{ width: 'max-content' }}>
            <div className="flex flex-col shrink-0" style={{ marginTop: 20, marginRight: 6 }}>
              {weekdayLabels.map((d, i) => (
                <div
                  key={i}
                  className="text-[9px] font-mono text-nx-dim text-center"
                  style={{ height: CELL, marginBottom: GAP, width: 10, lineHeight: CELL + 'px' }}
                >
                  {d}
                </div>
              ))}
            </div>
            {months.map((m, i) => (
              <MonthView
                key={i}
                ref={format(m, 'yyyy-MM') === currentMonthKey ? currentMonthRef : null}
                monthDate={m}
                todayStart={todayStart}
                countMap={countMap}
                focusLevel={focusLevel}
                dateLocale={dateLocale}
                label={label}
                onShow={showTip}
                onHide={() => setTip(null)}
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => scroll(1)}
          aria-label={t('heatmap.next', 'Próximos meses')}
          className="w-6 h-6 shrink-0 flex items-center justify-center rounded border border-nx-border text-nx-dim hover:text-nx-bright transition-colors cursor-pointer"
        >
          ›
        </button>
      </div>

      {tip && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-20 px-2 py-1 rounded-md bg-nx-bright text-nx-surface text-[10.5px] font-mono whitespace-nowrap shadow-glow-md"
          style={{ left: tip.left, top: tip.top - 6, transform: 'translate(-50%, -100%)' }}
        >
          {tip.text}
        </div>
      )}
    </div>
  );
}

ActivityHeatmap.propTypes = {
  sessoes: PropTypes.arrayOf(PropTypes.shape({ started_at: PropTypes.string })).isRequired,
};
