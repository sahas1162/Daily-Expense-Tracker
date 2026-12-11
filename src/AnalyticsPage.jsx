import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  PiggyBank,
  Repeat,
  TrendingUp,
  Wallet
} from 'lucide-react';
import { isMonthlyExpense } from './purses.js';

const FALLBACK_COLORS = ['#7fa98d', '#e7a15a', '#8176df', '#4da886', '#dc7b91', '#4a9caf', '#b58d6b', '#6d8bb8'];
const RANGES = [
  { id: '3m', label: '3M', months: 3 },
  { id: '6m', label: '6M', months: 6 },
  { id: '12m', label: '12M', months: 12 },
  { id: 'all', label: 'All', months: null }
];

function getMonthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function addMonths(date, offset) {
  return new Date(date.getFullYear(), date.getMonth() + offset, 1);
}

function getCategoryColor(category, meta, index = 0) {
  return meta[category]?.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length];
}

export default function AnalyticsPage({ items, categories, purses, month, shift, fmt, prefs, meta, Bubble }) {
  const [rangeId, setRangeId] = useState('6m');
  const [hoveredMonth, setHoveredMonth] = useState(null);

  const monthFmt = useMemo(
    () => new Intl.DateTimeFormat(prefs.locale, { month: 'short', year: '2-digit' }),
    [prefs.locale]
  );
  const fullMonthFmt = useMemo(
    () => new Intl.DateTimeFormat(prefs.locale, { month: 'long', year: 'numeric' }),
    [prefs.locale]
  );
  const shortDateFmt = useMemo(
    () => new Intl.DateTimeFormat(prefs.locale, { month: 'short', day: 'numeric' }),
    [prefs.locale]
  );

  const monthKeys = useMemo(() => {
    const selectedRange = RANGES.find(r => r.id === rangeId) || RANGES[1];
    if (selectedRange.months) {
      const list = [];
      for (let i = selectedRange.months - 1; i >= 0; i--) {
        list.push(getMonthKey(addMonths(month, -i)));
      }
      return list;
    }
    const endKey = getMonthKey(month);
    const keys = new Set();
    for (const item of items) {
      const mk = item.date.slice(0, 7);
      if (mk <= endKey) keys.add(mk);
    }
    if (!keys.size) keys.add(endKey);
    const sorted = [...keys].sort();
    const [startY, startM] = sorted[0].split('-').map(Number);
    const [endY, endM] = endKey.split('-').map(Number);
    const totalMonths = Math.max(1, (endY - startY) * 12 + (endM - startM) + 1);
    const capped = Math.min(totalMonths, 24);
    const list = [];
    for (let i = capped - 1; i >= 0; i--) {
      list.push(getMonthKey(addMonths(month, -i)));
    }
    return list;
  }, [items, month, rangeId]);

  const monthSet = useMemo(() => new Set(monthKeys), [monthKeys]);

  const rangeItems = useMemo(
    () => items.filter(item => monthSet.has(item.date.slice(0, 7))),
    [items, monthSet]
  );

  const monthlySeries = useMemo(() => {
    const map = new Map();
    for (const key of monthKeys) {
      const [y, m] = key.split('-').map(Number);
      const d = new Date(y, m - 1, 1);
      map.set(key, {
        key,
        label: monthFmt.format(d),
        fullLabel: fullMonthFmt.format(d),
        income: 0,
        expense: 0
      });
    }
    for (const item of rangeItems) {
      const bucket = map.get(item.date.slice(0, 7));
      if (!bucket) continue;
      if (item.type === 'income') bucket.income += item.amount;
      else if (isMonthlyExpense(item)) bucket.expense += item.amount;
    }
    return [...map.values()].map(b => ({ ...b, net: b.income - b.expense }));
  }, [monthKeys, rangeItems, monthFmt, fullMonthFmt]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let creditSpent = 0;
    let pursePaid = 0;
    let purseContrib = 0;
    let recurringSpent = 0;
    const spendingDays = new Set();

    for (const item of rangeItems) {
      if (item.type === 'income') {
        income += item.amount;
      } else if (item.type === 'expense') {
        if (item.purseId && !item.purseContribution) {
          pursePaid += item.amount;
        }
        if (isMonthlyExpense(item)) {
          expense += item.amount;
          spendingDays.add(item.date);
          if (item.paidByCredit) creditSpent += item.amount;
          if (item.purseContribution) purseContrib += item.amount;
          if (item.recurring) recurringSpent += item.amount;
        }
      }
    }

    const net = income - expense;
    const savingsRate = income > 0 ? (net / income) * 100 : null;
    const avgMonthlyExpense = monthlySeries.length ? expense / monthlySeries.length : 0;
    const avgDailyExpense = spendingDays.size ? expense / spendingDays.size : 0;

    return {
      income,
      expense,
      net,
      savingsRate,
      avgMonthlyExpense,
      avgDailyExpense,
      spendingDays: spendingDays.size,
      creditSpent,
      pursePaid,
      purseContrib,
      recurringSpent
    };
  }, [rangeItems, monthlySeries.length]);

  const categoryBreakdown = useMemo(() => {
    const sums = new Map();
    for (const item of rangeItems) {
      if (!isMonthlyExpense(item)) continue;
      const key = item.purseContribution ? 'Purse contributions' : item.category || 'Other';
      sums.set(key, (sums.get(key) || 0) + item.amount);
    }
    const entries = [...sums.entries()]
      .map(([name, amount], idx) => ({
        name,
        amount,
        share: totals.expense > 0 ? (amount / totals.expense) * 100 : 0,
        color: name === 'Purse contributions' ? '#5c876c' : getCategoryColor(name, meta, idx)
      }))
      .sort((a, b) => b.amount - a.amount);
    return entries;
  }, [rangeItems, totals.expense, meta]);

  const incomeBreakdown = useMemo(() => {
    const sums = new Map();
    for (const item of rangeItems) {
      if (item.type !== 'income') continue;
      const key = item.sourceName || 'Other income';
      sums.set(key, (sums.get(key) || 0) + item.amount);
    }
    return [...sums.entries()]
      .map(([name, amount]) => ({
        name,
        amount,
        share: totals.income > 0 ? (amount / totals.income) * 100 : 0
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [rangeItems, totals.income]);

  const weekdayPattern = useMemo(() => {
    const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const totalsByDay = Array(7).fill(0);
    const countsByDay = Array(7).fill(0);
    for (const item of rangeItems) {
      if (!isMonthlyExpense(item)) continue;
      const d = new Date(`${item.date}T12:00:00`);
      const idx = (d.getDay() + 6) % 7; // Monday = 0
      totalsByDay[idx] += item.amount;
      countsByDay[idx] += 1;
    }
    const maxVal = Math.max(1, ...totalsByDay);
    return labels.map((label, idx) => ({
      label,
      total: totalsByDay[idx],
      count: countsByDay[idx],
      pct: (totalsByDay[idx] / maxVal) * 100
    }));
  }, [rangeItems]);

  const topExpenses = useMemo(() => {
    return rangeItems
      .filter(isMonthlyExpense)
      .sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date))
      .slice(0, 5);
  }, [rangeItems]);

  const maxChartVal = useMemo(() => {
    return Math.max(1, ...monthlySeries.flatMap(m => [m.income, m.expense]));
  }, [monthlySeries]);

  const activeMonth = hoveredMonth || monthlySeries[monthlySeries.length - 1];
  const topCategory = categoryBreakdown[0];

  // Build SVG donut segments
  const donutSegments = useMemo(() => {
    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return categoryBreakdown.slice(0, 6).map(cat => {
      const length = (cat.share / 100) * circumference;
      const seg = {
        ...cat,
        strokeDasharray: `${Math.max(0, length - 2)} ${circumference}`,
        strokeDashoffset: -offset
      };
      offset += length;
      return seg;
    });
  }, [categoryBreakdown]);

  return (
    <section className="inner analytics-page">
      <div className="page-title">
        <div>
          <div className="eyebrow"><i /> INSIGHTS & TRENDS</div>
          <h1>Analytics</h1>
          <p>Spot patterns in your cash flow, categories, and spending rhythm.</p>
        </div>
        <div className="analytics-controls" data-tour-anchor="analytics-range">
          <div className="range-pills" role="group" aria-label="Timeframe">
            {RANGES.map(r => (
              <button
                key={r.id}
                type="button"
                className={rangeId === r.id ? 'active' : ''}
                onClick={() => setRangeId(r.id)}
              >
                {r.label}
              </button>
            ))}
          </div>
          <div className="month-control">
            <button type="button" onClick={() => shift(-1)} aria-label="Previous month">
              <ChevronLeft size={16} />
            </button>
            <b>{fullMonthFmt.format(month)}</b>
            <button type="button" onClick={() => shift(1)} aria-label="Next month">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {!rangeItems.length ? (
        <article className="panel target-empty">
          <span><TrendingUp size={22} /></span>
          <b>No data in this timeframe yet</b>
          <p>Add income or expense entries—or switch to another month or timeframe—to see your spending trends and category breakdown.</p>
        </article>
      ) : (
        <>
          <section className="analytics-kpis">
            <article className="panel analytics-kpi">
              <div className="kpi-top">
                <span>Savings rate</span>
                <span className="stat-icon mint"><TrendingUp size={16} /></span>
              </div>
              <strong className={totals.net >= 0 ? 'income-color' : 'expense-color'}>
                {totals.savingsRate === null ? '—' : `${Math.round(totals.savingsRate)}%`}
              </strong>
              <small>
                {totals.net >= 0 ? '+' : ''}{fmt(totals.net)} net across {monthlySeries.length} {monthlySeries.length === 1 ? 'month' : 'months'}
              </small>
            </article>

            <article className="panel analytics-kpi">
              <div className="kpi-top">
                <span>Avg. monthly spend</span>
                <span className="stat-icon peach"><Wallet size={16} /></span>
              </div>
              <strong>{fmt(totals.avgMonthlyExpense)}</strong>
              <small>{fmt(totals.expense)} total spent in range</small>
            </article>

            <article className="panel analytics-kpi">
              <div className="kpi-top">
                <span>Avg. active day</span>
                <span className="stat-icon lilac"><Calendar size={16} /></span>
              </div>
              <strong>{fmt(totals.avgDailyExpense)}</strong>
              <small>{totals.spendingDays} spending {totals.spendingDays === 1 ? 'day' : 'days'} recorded</small>
            </article>

            <article className="panel analytics-kpi">
              <div className="kpi-top">
                <span>Top category</span>
                {topCategory ? <Bubble category={topCategory.name} size={16} /> : <span className="stat-icon mint"><PiggyBank size={16} /></span>}
              </div>
              <strong>{topCategory ? topCategory.name : '—'}</strong>
              <small>
                {topCategory ? `${fmt(topCategory.amount)} · ${Math.round(topCategory.share)}% of spending` : 'No expenses yet'}
              </small>
            </article>
          </section>

          <section className="analytics-main-grid">
            <article className="panel analytics-trend-panel">
              <div className="panel-head">
                <div>
                  <span className="kicker">CASH FLOW OVER TIME</span>
                  <h2>Income vs. expenses</h2>
                </div>
                {activeMonth && (
                  <div className="trend-hover-summary">
                    <b>{activeMonth.fullLabel}</b>
                    <span>
                      <em className="income-color">+{fmt(activeMonth.income, true)}</em>
                      {' · '}
                      <em>−{fmt(activeMonth.expense, true)}</em>
                    </span>
                  </div>
                )}
              </div>

              <div className="legend">
                <span><i className="legend-inc-bar" /> Income</span>
                <span><i className="legend-exp-bar" /> Expenses</span>
                <b>{fmt(totals.income - totals.expense)} <small>net</small></b>
              </div>

              <div className="analytics-bar-chart">
                <div className="axis">
                  <span>{fmt(maxChartVal, true)}</span>
                  <span>{fmt(maxChartVal * 0.66, true)}</span>
                  <span>{fmt(maxChartVal * 0.33, true)}</span>
                  <span>0</span>
                </div>
                <div className="plot">
                  <div className="gridlines"><i /><i /><i /><i /></div>
                  <div className="grouped-bars">
                    {monthlySeries.map(m => {
                      const incH = m.income ? Math.max(4, (m.income / maxChartVal) * 100) : 0;
                      const expH = m.expense ? Math.max(4, (m.expense / maxChartVal) * 100) : 0;
                      return (
                        <div
                          key={m.key}
                          className={`grouped-col ${activeMonth?.key === m.key ? 'is-active' : ''}`}
                          onMouseEnter={() => setHoveredMonth(m)}
                          onMouseLeave={() => setHoveredMonth(null)}
                          title={`${m.fullLabel}\nIncome: ${fmt(m.income)}\nExpenses: ${fmt(m.expense)}\nNet: ${fmt(m.net)}`}
                        >
                          <div className="grouped-pair">
                            <span className="bar-inc" style={{ height: `${incH}%` }} />
                            <span className="bar-exp" style={{ height: `${expH}%` }} />
                          </div>
                          <small>{m.label}</small>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </article>

            <article className="panel analytics-donut-panel">
              <div className="panel-head">
                <div>
                  <span className="kicker">SPENDING MIX</span>
                  <h2>Category share</h2>
                </div>
              </div>
              {categoryBreakdown.length ? (
                <div className="donut-layout">
                  <div className="donut-wrap">
                    <svg viewBox="0 0 132 132" className="donut-svg" aria-label="Spending by category">
                      <circle cx="66" cy="66" r="52" fill="none" stroke="#f0f3f1" strokeWidth="16" />
                      {donutSegments.map(seg => (
                        <circle
                          key={seg.name}
                          cx="66"
                          cy="66"
                          r="52"
                          fill="none"
                          stroke={seg.color}
                          strokeWidth="16"
                          strokeDasharray={seg.strokeDasharray}
                          strokeDashoffset={seg.strokeDashoffset}
                          strokeLinecap="butt"
                          transform="rotate(-90 66 66)"
                        />
                      ))}
                    </svg>
                    <div className="donut-center">
                      <small>Total spent</small>
                      <b>{fmt(totals.expense, true)}</b>
                    </div>
                  </div>
                  <div className="donut-legend">
                    {categoryBreakdown.slice(0, 6).map(cat => (
                      <div className="donut-legend-row" key={cat.name}>
                        <i style={{ background: cat.color }} />
                        <span>{cat.name}</span>
                        <b>{Math.round(cat.share)}%</b>
                        <small>{fmt(cat.amount)}</small>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="empty-note">No counted expenses in this timeframe.</p>
              )}
            </article>
          </section>

          <section className="analytics-sub-grid">
            <article className="panel">
              <div className="panel-head">
                <div>
                  <span className="kicker">WEEKLY RHYTHM</span>
                  <h2>Spending by day of week</h2>
                </div>
              </div>
              <div className="weekday-bars">
                {weekdayPattern.map(day => (
                  <div className="weekday-col" key={day.label} title={`${day.label}: ${fmt(day.total)} (${day.count} entries)`}>
                    <div className="weekday-track">
                      <i style={{ height: `${day.total ? Math.max(6, day.pct) : 0}%` }} />
                    </div>
                    <b>{day.label}</b>
                    <small>{day.total ? fmt(day.total, true) : '—'}</small>
                  </div>
                ))}
              </div>
            </article>

            <article className="panel">
              <div className="panel-head">
                <div>
                  <span className="kicker">HOW YOU PAID & EARNED</span>
                  <h2>Payment & income mix</h2>
                </div>
              </div>
              <div className="mix-list">
                <div className="mix-row">
                  <span className="mix-icon mint"><CreditCard size={15} /></span>
                  <div>
                    <b>Paid by credit</b>
                    <small>{totals.expense ? `${Math.round((totals.creditSpent / totals.expense) * 100)}% of counted expenses` : 'No expenses'}</small>
                  </div>
                  <strong>{fmt(totals.creditSpent)}</strong>
                </div>
                <div className="mix-row">
                  <span className="mix-icon lilac"><Repeat size={15} /></span>
                  <div>
                    <b>Recurring expenses</b>
                    <small>{totals.expense ? `${Math.round((totals.recurringSpent / totals.expense) * 100)}% of counted expenses` : 'No expenses'}</small>
                  </div>
                  <strong>{fmt(totals.recurringSpent)}</strong>
                </div>
                <div className="mix-row">
                  <span className="mix-icon peach"><PiggyBank size={15} /></span>
                  <div>
                    <b>Purse activity</b>
                    <small>{fmt(totals.purseContrib)} saved · {fmt(totals.pursePaid)} spent from purses</small>
                  </div>
                  <strong>{purses.length} {purses.length === 1 ? 'purse' : 'purses'}</strong>
                </div>
              </div>

              {incomeBreakdown.length > 0 && (
                <div className="income-mix-section">
                  <span className="kicker">TOP INCOME SOURCES</span>
                  {incomeBreakdown.slice(0, 3).map(src => (
                    <div className="income-mix-row" key={src.name}>
                      <span className="income-mix-name"><ArrowDownLeft size={13} />{src.name}</span>
                      <div className="report-track"><i style={{ width: `${src.share}%`, background: '#579173' }} /></div>
                      <b>{fmt(src.amount)}</b>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </section>

          <section className="panel analytics-top-expenses">
            <div className="panel-head">
              <div>
                <span className="kicker">BIGGEST ITEMS</span>
                <h2>Largest expenses in this period</h2>
              </div>
            </div>
            {topExpenses.length ? (
              <div className="top-expense-list">
                {topExpenses.map(item => (
                  <div className="top-expense-row" key={item.id}>
                    {item.purseContribution ? (
                      <span className="income-row-icon purse-entry-icon"><PiggyBank size={16} /></span>
                    ) : (
                      <Bubble category={item.category} size={16} />
                    )}
                    <div className="top-expense-meta">
                      <b>{item.title}</b>
                      <small>
                        {item.purseContribution ? 'Purse contribution' : item.category}
                        {' · '}
                        {shortDateFmt.format(new Date(`${item.date}T12:00:00`))}
                      </small>
                    </div>
                    <strong className="top-expense-amount">
                      <ArrowUpRight size={13} />
                      {fmt(item.amount)}
                    </strong>
                  </div>
                ))}
              </div>
            ) : (
              <p className="empty-note">No expenses recorded in this timeframe.</p>
            )}
          </section>
        </>
      )}
    </section>
  );
}
