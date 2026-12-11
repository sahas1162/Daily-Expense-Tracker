import { isMonthlyExpense, purseBalance } from './purses.js';
import {
  CREDIT_TARGET_CATEGORY,
  localDateKey,
  targetCategoryLabel,
  targetRange,
  targetSpent,
} from './targets.js';

const monthId = (d) => String(d || '').slice(0, 7);

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
  'can', 'may', 'might', 'i', 'me', 'my', 'mine', 'you', 'your', 'we', 'our',
  'it', 'its', 'this', 'that', 'these', 'those', 'in', 'on', 'at', 'to', 'for',
  'of', 'with', 'by', 'from', 'about', 'into', 'as', 'and', 'or', 'but', 'if',
  'what', 'which', 'who', 'whom', 'when', 'where', 'why', 'how', 'much', 'many',
  'show', 'tell', 'give', 'find', 'search', 'list', 'get', 'see', 'check',
  'please', 'app', 'ledger', 'personal', 'money', 'amount',
]);

const MONTH_NAMES = [
  ['january', 'jan'],
  ['february', 'feb'],
  ['march', 'mar'],
  ['april', 'apr'],
  ['may'],
  ['june', 'jun'],
  ['july', 'jul'],
  ['august', 'aug'],
  ['september', 'sep', 'sept'],
  ['october', 'oct'],
  ['november', 'nov'],
  ['december', 'dec'],
];

function formatMonthLabel(date, locale) {
  return new Intl.DateTimeFormat(locale || 'en', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function addMonths(date, offset) {
  return new Date(date.getFullYear(), date.getMonth() + offset, 1);
}

function getMonthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s&'-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function resolveTimeframe(q, activeMonth, locale) {
  const now = new Date();
  const today = localDateKey(now);

  if (/\byesterday\b/.test(q)) {
    const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yKey = localDateKey(y);
    return {
      kind: 'range',
      start: yKey,
      end: yKey,
      label: `yesterday (${yKey})`,
      explicit: true,
    };
  }

  if (/\btoday\b|\btoday's\b/.test(q)) {
    return {
      kind: 'range',
      start: today,
      end: today,
      label: `today (${today})`,
      explicit: true,
    };
  }

  if (/\b(this week|past week|last 7 days|past 7 days)\b/.test(q)) {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    return {
      kind: 'range',
      start: localDateKey(start),
      end: today,
      label: 'the last 7 days',
      explicit: true,
    };
  }

  if (/\b(last month|previous month|prev month)\b/.test(q)) {
    const prev = addMonths(activeMonth, -1);
    return {
      kind: 'month',
      ym: getMonthKey(prev),
      date: prev,
      label: formatMonthLabel(prev, locale),
      explicit: true,
    };
  }

  if (/\b(this month|current month)\b/.test(q)) {
    return {
      kind: 'month',
      ym: getMonthKey(activeMonth),
      date: activeMonth,
      label: formatMonthLabel(activeMonth, locale),
      explicit: true,
    };
  }

  if (/\b(all time|ever|overall|entire|all entries|all transactions)\b/.test(q)) {
    return {
      kind: 'all',
      label: 'all time',
      explicit: true,
    };
  }

  if (/\b(this year|current year)\b/.test(q)) {
    const yr = String(now.getFullYear());
    return {
      kind: 'range',
      start: `${yr}-01-01`,
      end: `${yr}-12-31`,
      label: yr,
      explicit: true,
    };
  }

  if (/\blast year\b/.test(q)) {
    const yr = String(now.getFullYear() - 1);
    return {
      kind: 'range',
      start: `${yr}-01-01`,
      end: `${yr}-12-31`,
      label: yr,
      explicit: true,
    };
  }

  for (let m = 0; m < MONTH_NAMES.length; m++) {
    const aliases = MONTH_NAMES[m];
    const re = new RegExp(`\\b(${aliases.join('|')})(?:\\s+(\\d{4}))?\\b`, 'i');
    const match = q.match(re);
    if (match) {
      const year = match[2] ? Number(match[2]) : activeMonth.getFullYear();
      const targetDate = new Date(year, m, 1);
      return {
        kind: 'month',
        ym: getMonthKey(targetDate),
        date: targetDate,
        label: formatMonthLabel(targetDate, locale),
        explicit: true,
      };
    }
  }

  return {
    kind: 'month',
    ym: getMonthKey(activeMonth),
    date: activeMonth,
    label: formatMonthLabel(activeMonth, locale),
    explicit: false,
  };
}

function filterByTimeframe(items, timeframe) {
  if (timeframe.kind === 'all') return items;
  if (timeframe.kind === 'month') {
    return items.filter((x) => monthId(x.date) === timeframe.ym);
  }
  return items.filter((x) => x.date >= timeframe.start && x.date <= timeframe.end);
}

function parseAmountFilter(q) {
  const between = q.match(/\bbetween\s+(\d+(?:\.\d+)?)\s+(?:and|to|-)\s+(\d+(?:\.\d+)?)/);
  if (between) {
    const a = Number(between[1]);
    const b = Number(between[2]);
    return { min: Math.min(a, b), max: Math.max(a, b), label: `between ${Math.min(a, b)} and ${Math.max(a, b)}` };
  }
  const over = q.match(/\b(?:over|above|more than|greater than|at least|>=?)\s+(\d+(?:\.\d+)?)/);
  if (over) {
    return { min: Number(over[1]), max: Infinity, label: `above ${over[1]}` };
  }
  const under = q.match(/\b(?:under|below|less than|at most|<=?)\s+(\d+(?:\.\d+)?)/);
  if (under) {
    return { min: -Infinity, max: Number(under[1]), label: `under ${under[1]}` };
  }
  return null;
}

function parseQuery(rawQuery, context) {
  const query = String(rawQuery || '').trim();
  const q = query.toLowerCase();
  const tokens = tokenize(query);
  const meaningfulTokens = tokens.filter((t) => !STOP_WORDS.has(t) && t.length >= 2);

  const {
    categories = [],
    purses = [],
    dues = [],
    incomeSources = [],
    month = new Date(),
    prefs = { locale: 'en-IN' },
  } = context;

  const timeframe = resolveTimeframe(q, month, prefs.locale);
  const amountFilter = parseAmountFilter(q);

  const matchedCategories = categories.filter((cat) => {
    const lower = cat.toLowerCase();
    if (q.includes(lower)) return true;
    const words = lower.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
    return words.some((w) => tokens.includes(w));
  });

  const matchedPurse = purses.find((p) => {
    const lower = p.name.toLowerCase();
    return q.includes(lower) || lower.split(/\s+/).some((w) => w.length >= 3 && tokens.includes(w));
  });

  const matchedPerson = dues.find((d) => {
    const lower = d.person.toLowerCase();
    return q.includes(lower) || lower.split(/\s+/).some((w) => w.length >= 3 && tokens.includes(w));
  });

  const matchedIncomeSource = incomeSources.find((s) => {
    const lower = s.name.toLowerCase();
    if (q.includes(lower)) return true;
    if (lower.split(/\s+/).some((w) => w.length >= 3 && tokens.includes(w))) return true;
    return s.subfields?.some((f) => q.includes(f.name.toLowerCase()));
  });

  const intents = {
    isHowTo: /\b(how do i|how to|how does|how can i|where is|where can i|what is|explain|guide|help me|process|steps?|walkthrough|walk me through)\b/.test(q),
    isStepByStep: /\b(step by step|step-by-step|steps|process|in detail|detailed|elaborate|walk me through|walkthrough|more detail|tell me more)\b/.test(q),
    isActionCreate: /\b(add|create|new|record|log|make|set up|setup|attach|upload|enable)\b/.test(q),
    isCompare: /\b(compare|vs|versus|difference|better|worse|change|trend|growth|than last)\b/.test(q),
    isMax: /\b(biggest|largest|highest|most|top|max|maximum|expensive|priciest)\b/.test(q),
    isMin: /\b(smallest|lowest|least|min|minimum|cheapest)\b/.test(q),
    isAverage: /\b(average|avg|per day|daily average|typical)\b/.test(q),
    isCount: /\b(how many|count|number of)\b/.test(q),
    isList: /\b(show|list|which|who|what are|find|search|lookup|look up|display)\b/.test(q),
    isCredit: /\b(credit|credit card)\b/.test(q),
    isRecurring: /\b(recurring|subscription|subscriptions|repeat|monthly bill)\b/.test(q),
    isReceipt: /\b(receipt|receipts|attachment|attachments|pdf|photo|image)\b/.test(q),
    wantsExpense: /\b(spend|spent|spending|expense|expenses|cost|paid|bought|purchase)\b/.test(q),
    wantsIncome: /\b(income|earn|earned|earning|salary|received|revenue)\b/.test(q),
  };

  return {
    raw: query,
    q,
    tokens,
    meaningfulTokens,
    timeframe,
    amountFilter,
    matchedCategories,
    matchedPurse,
    matchedPerson,
    matchedIncomeSource,
    intents,
  };
}

function getCategoryTotals(expenses) {
  const totals = new Map();
  for (const item of expenses) {
    if (item.purseContribution) continue;
    const cat = item.category || 'Other';
    totals.set(cat, (totals.get(cat) || 0) + item.amount);
  }
  return [...totals.entries()].sort((a, b) => b[1] - a[1]);
}

function buildModuleRegistry() {
  return [
    {
      id: 'overview',
      name: 'Overview',
      page: 'Overview',
      keywords: [
        ['overview', 4], ['summary', 4], ['balance', 4], ['available balance', 5],
        ['dashboard', 3], ['home', 2], ['net', 2], ['snapshot', 2], ['glance', 2],
      ],
      howTo:
        'Overview gives you a quick snapshot of the selected month: Available Balance (income minus counted expenses), total income, total spent, a daily spending rhythm chart, top budgets, and recent activity. Click "Add entry" to record a new expense or income.',
      steps:
        'How to use Overview:\n1. Check your Available balance, Income this month, and Total spent cards at the top.\n2. Use the month arrows (< >) on the Spending rhythm chart to switch months.\n3. Click "Add entry" to quickly record an expense or income.\n4. Click "Manage budgets" or "See all activity" to jump to detailed views.',
      resolve(parsed, ctx) {
        const { items, fmt } = ctx;
        const { timeframe, intents } = parsed;
        if (intents.isStepByStep) {
          return { text: this.steps, action: { label: 'Open Overview', page: this.page } };
        }
        if (intents.isHowTo) {
          return { text: this.howTo, action: { label: 'Open Overview', page: this.page } };
        }
        const scoped = filterByTimeframe(items, timeframe);
        const income = scoped.filter((x) => x.type === 'income').reduce((s, x) => s + x.amount, 0);
        const expenses = scoped.filter(isMonthlyExpense);
        const spent = expenses.reduce((s, x) => s + x.amount, 0);
        const balance = income - spent;
        const topCat = getCategoryTotals(expenses)[0];
        const topNote = topCat ? `\n• Top category: ${topCat[0]} (${fmt(topCat[1])})` : '';
        return {
          text: `Summary for ${timeframe.label}:\n• Income: ${fmt(income)} (${scoped.filter((x) => x.type === 'income').length} entries)\n• Spent: ${fmt(spent)} (${expenses.length} expenses)\n• Net balance: ${fmt(balance)}${topNote}`,
          action: { label: 'Open Overview', page: this.page },
        };
      },
    },
    {
      id: 'analytics',
      name: 'Analytics',
      page: 'Analytics',
      keywords: [
        ['analytics', 5], ['trend', 4], ['trends', 4], ['compare', 4], ['comparison', 4],
        ['habit', 3], ['habits', 3], ['weekday', 4], ['average', 4], ['avg', 4],
        ['savings rate', 5], ['cash flow', 4], ['cashflow', 4], ['6m', 3], ['3m', 3], ['12m', 3],
        ['vs', 3], ['versus', 3], ['previous', 2],
      ],
      howTo:
        'Analytics shows multi-month cash flow (3M, 6M, 12M, or All), savings rate, average daily spend, category share breakdown, weekday spending habits, and your top/recurring/credit expenses.',
      steps:
        'How to explore Analytics:\n1. Open Analytics from the left sidebar.\n2. Pick a timeframe (3M, 6M, 12M, or All) in the top-right.\n3. Review your Cash Flow bars, Category Share donut, and Weekday Habits.\n4. Hover over bars or months to inspect exact income and spending numbers.',
      resolve(parsed, ctx) {
        const { items, month, prefs, fmt } = ctx;
        const { intents, timeframe } = parsed;
        if (intents.isStepByStep) {
          return { text: this.steps, action: { label: 'Open Analytics', page: this.page } };
        }
        if (intents.isHowTo) {
          return { text: this.howTo, action: { label: 'Open Analytics', page: this.page } };
        }

        if (intents.isCompare) {
          const curYm = getMonthKey(month);
          const prevDate = addMonths(month, -1);
          const prevYm = getMonthKey(prevDate);
          const curExp = items.filter((x) => monthId(x.date) === curYm && isMonthlyExpense(x));
          const prevExp = items.filter((x) => monthId(x.date) === prevYm && isMonthlyExpense(x));
          const curSpent = curExp.reduce((s, x) => s + x.amount, 0);
          const prevSpent = prevExp.reduce((s, x) => s + x.amount, 0);
          const curInc = items.filter((x) => monthId(x.date) === curYm && x.type === 'income').reduce((s, x) => s + x.amount, 0);
          const prevInc = items.filter((x) => monthId(x.date) === prevYm && x.type === 'income').reduce((s, x) => s + x.amount, 0);
          const diff = curSpent - prevSpent;
          const pct = prevSpent > 0 ? Math.round((diff / prevSpent) * 100) : null;
          const dir = diff > 0 ? `up ${fmt(diff)}` : diff < 0 ? `down ${fmt(Math.abs(diff))}` : 'unchanged';
          return {
            text: `Comparing ${formatMonthLabel(month, prefs.locale)} vs ${formatMonthLabel(prevDate, prefs.locale)}:\n• Spending: ${fmt(curSpent)} vs ${fmt(prevSpent)} (${dir}${pct !== null ? `, ${pct > 0 ? '+' : ''}${pct}%` : ''})\n• Income: ${fmt(curInc)} vs ${fmt(prevInc)}`,
            action: { label: 'Open Analytics', page: this.page },
          };
        }

        if (intents.isAverage) {
          const scoped = filterByTimeframe(items, timeframe).filter(isMonthlyExpense);
          const total = scoped.reduce((s, x) => s + x.amount, 0);
          const uniqueDays = new Set(scoped.map((x) => x.date)).size;
          const daysInScope =
            timeframe.kind === 'month'
              ? new Date(timeframe.date.getFullYear(), timeframe.date.getMonth() + 1, 0).getDate()
              : Math.max(1, uniqueDays);
          return {
            text: `For ${timeframe.label}, your total spending is ${fmt(total)} across ${uniqueDays} active spending ${uniqueDays === 1 ? 'day' : 'days'} (average ${fmt(total / Math.max(1, daysInScope))} per day, or ${fmt(total / Math.max(1, scoped.length))} per expense).`,
            action: { label: 'Open Analytics', page: this.page },
          };
        }

        const scoped = filterByTimeframe(items, timeframe);
        const income = scoped.filter((x) => x.type === 'income').reduce((s, x) => s + x.amount, 0);
        const expenses = scoped.filter(isMonthlyExpense);
        const spent = expenses.reduce((s, x) => s + x.amount, 0);
        const savingsRate = income > 0 ? Math.round(((income - spent) / income) * 100) : 0;
        const cats = getCategoryTotals(expenses).slice(0, 3);
        const catLines = cats.length
          ? `\nTop categories:\n${cats.map(([c, v], i) => `${i + 1}. ${c}: ${fmt(v)}`).join('\n')}`
          : '';
        return {
          text: `Analytics for ${timeframe.label}:\n• Income: ${fmt(income)} · Spent: ${fmt(spent)}\n• Savings rate: ${income > 0 ? `${savingsRate}%` : 'N/A (no income recorded)'}${catLines}`,
          action: { label: 'Open Analytics', page: this.page },
        };
      },
    },
    {
      id: 'transactions',
      name: 'Transactions',
      page: 'Transactions',
      keywords: [
        ['transaction', 4], ['transactions', 4], ['entry', 3], ['entries', 3],
        ['activity', 3], ['expense', 3], ['expenses', 3], ['spent', 3], ['spend', 3],
        ['recent', 4], ['latest', 4], ['last', 3], ['receipt', 4], ['receipts', 4],
        ['recurring', 4], ['subscription', 4], ['credit', 4], ['biggest', 4],
        ['largest', 4], ['highest', 4], ['smallest', 3], ['lowest', 3],
        ['filter', 3], ['search', 3], ['find', 3], ['add', 2], ['edit', 2], ['delete', 2],
      ],
      howTo:
        'To add a transaction, click "Add entry" (on Overview or Transactions), choose Expense or Income, fill in Description, Amount, Date, and Category (or Income source), then click Save. You can also attach receipts (up to 1 MB), mark recurring or paid by credit, and filter or export CSV from Transactions.',
      steps:
        'Step-by-step: How to add a transaction:\n1. Go to Overview or Transactions ("All activity") and click "Add entry".\n2. At the top of the form, choose Expense or Income.\n3. Enter a Description (e.g., "Lunch with Maya"), Amount, and Date.\n4. If Expense: pick an Expense category, and optionally choose "Pay from a purse", check "Paid by credit", check "Repeat monthly", or attach a receipt (image/PDF up to 1 MB).\n5. If Income: select an Income source (and optional Sub-field).\n6. Add an optional Note if needed, then click "Save expense" or "Save income".',
      resolve(parsed, ctx) {
        const { items, fmt } = ctx;
        const {
          timeframe,
          amountFilter,
          matchedCategories,
          intents,
          meaningfulTokens,
        } = parsed;

        if (intents.isStepByStep || (intents.isHowTo && intents.isActionCreate)) {
          return { text: this.steps, action: { label: 'Open Transactions', page: this.page } };
        }
        if (intents.isHowTo) {
          return { text: this.howTo, action: { label: 'Open Transactions', page: this.page } };
        }

        let pool = filterByTimeframe(items, timeframe);
        const scopeLabel = timeframe.label;

        if (intents.wantsIncome && !intents.wantsExpense) {
          pool = pool.filter((x) => x.type === 'income');
        } else if (intents.wantsExpense && !intents.wantsIncome) {
          pool = pool.filter(isMonthlyExpense);
        }

        if (matchedCategories.length) {
          pool = pool.filter((x) => x.type === 'expense' && matchedCategories.includes(x.category));
        }
        if (intents.isCredit) {
          pool = pool.filter((x) => x.type === 'expense' && x.paidByCredit === true);
        }
        if (intents.isRecurring) {
          pool = pool.filter((x) => x.type === 'expense' && x.recurring === true);
        }
        if (intents.isReceipt) {
          pool = pool.filter((x) => Boolean(x.receipt));
        }
        if (amountFilter) {
          pool = pool.filter((x) => x.amount >= amountFilter.min && x.amount <= amountFilter.max);
        }

        // Apply free-text keyword filter if user named a specific merchant/description
        const moduleNoise = new Set([
          'transaction', 'transactions', 'expense', 'expenses', 'income', 'entry', 'entries',
          'spend', 'spent', 'spending', 'total', 'recent', 'latest', 'last', 'biggest', 'largest',
          'highest', 'smallest', 'lowest', 'top', 'credit', 'recurring', 'receipt', 'receipts',
          'today', 'yesterday', 'week', 'month', 'year', 'over', 'above', 'under', 'below', 'between',
        ]);
        const searchTerms = meaningfulTokens.filter(
          (t) =>
            !moduleNoise.has(t) &&
            !matchedCategories.some((c) => c.toLowerCase().includes(t)) &&
            !/^\d+(?:\.\d+)?$/.test(t) &&
            !MONTH_NAMES.some((aliases) => aliases.includes(t))
        );

        if (searchTerms.length) {
          const narrowed = pool.filter((x) => {
            const hay = `${x.title || ''} ${x.category || ''} ${x.sourceName || ''} ${x.subfieldName || ''} ${x.note || ''}`.toLowerCase();
            return searchTerms.every((term) => hay.includes(term));
          });
          if (narrowed.length) pool = narrowed;
          else if (!matchedCategories.length && !intents.isCredit && !intents.isRecurring && !intents.isReceipt && !amountFilter) {
            pool = [];
          }
        }

        if (!pool.length) {
          return {
            text: `No matching entries found for ${scopeLabel}${matchedCategories.length ? ` in ${matchedCategories.join(', ')}` : ''}${searchTerms.length ? ` matching "${searchTerms.join(' ')}"` : ''}.`,
            action: { label: 'Open Transactions', page: this.page },
          };
        }

        const sortedByDate = [...pool].sort(
          (a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0)
        );
        const total = pool.reduce((s, x) => s + x.amount, 0);

        if (intents.isMax || intents.isMin) {
          const byAmount = [...pool].sort((a, b) => (intents.isMax ? b.amount - a.amount : a.amount - b.amount));
          const top = byAmount[0];
          return {
            text: `${intents.isMax ? 'Largest' : 'Smallest'} matching entry in ${scopeLabel}:\n• "${top.title}" — ${fmt(top.amount)} (${top.type === 'income' ? top.sourceName || 'Income' : top.category}, ${top.date})`,
            action: { label: 'Open Transactions', page: this.page },
          };
        }

        const lines = sortedByDate.slice(0, 5).map(
          (x) => `• ${x.date} · ${x.title}: ${x.type === 'income' ? '+' : '−'}${fmt(x.amount)}`
        );
        const more = sortedByDate.length > 5 ? `\n…and ${sortedByDate.length - 5} more.` : '';
        return {
          text: `Found ${pool.length} ${pool.length === 1 ? 'entry' : 'entries'} for ${scopeLabel} totaling ${fmt(total)}:\n${lines.join('\n')}${more}`,
          action: { label: 'Open Transactions', page: this.page },
        };
      },
    },
    {
      id: 'budgets',
      name: 'Budgets',
      page: 'Budgets',
      keywords: [
        ['budget', 5], ['budgets', 5], ['limit', 4], ['limits', 4],
        ['over budget', 5], ['remaining', 3], ['left', 2], ['plan', 2],
      ],
      howTo:
        'Budgets let you set a monthly spending limit for each expense category. Open Budgets to add a new category limit, adjust existing limits inline, or remove ones you no longer need.',
      steps:
        'Step-by-step: How to manage Budgets:\n1. Open Budgets from the left sidebar.\n2. Click "Add budget" to create a limit for an unbudgeted category.\n3. Type a new number in the "Limit" field on any budget card to update it immediately.\n4. Click the "×" button on a card to remove that category budget.',
      resolve(parsed, ctx) {
        const { items, budgets, fmt } = ctx;
        const { intents, timeframe, matchedCategories } = parsed;
        if (intents.isStepByStep || (intents.isHowTo && intents.isActionCreate)) {
          return { text: this.steps, action: { label: 'Open Budgets', page: this.page } };
        }
        if (intents.isHowTo) {
          return { text: this.howTo, action: { label: 'Open Budgets', page: this.page } };
        }
        if (!budgets.length) {
          return {
            text: 'You have no monthly budgets configured yet. You can add category limits on the Budgets page.',
            action: { label: 'Open Budgets', page: this.page },
          };
        }

        const ym = timeframe.kind === 'month' ? timeframe.ym : getMonthKey(ctx.month);
        const monthExp = items.filter((x) => monthId(x.date) === ym && x.type === 'expense' && !x.purseId);
        const targetBudgets = matchedCategories.length
          ? budgets.filter((b) => matchedCategories.includes(b.name))
          : budgets;

        if (!targetBudgets.length) {
          const cat = matchedCategories[0];
          const spentCat = monthExp.filter((x) => x.category === cat).reduce((s, x) => s + x.amount, 0);
          return {
            text: `${cat} does not have a monthly budget set yet. You spent ${fmt(spentCat)} on ${cat} in ${timeframe.label}.`,
            action: { label: 'Open Budgets', page: this.page },
          };
        }

        const lines = targetBudgets.map((b) => {
          const total = monthExp.filter((x) => x.category === b.name).reduce((s, x) => s + x.amount, 0);
          const pct = b.limit ? Math.round((total / b.limit) * 100) : 0;
          const status = total > b.limit ? `Over by ${fmt(total - b.limit)}` : `${fmt(b.limit - total)} left`;
          return `• ${b.name}: ${fmt(total)} / ${fmt(b.limit)} (${pct}% · ${status})`;
        });
        return {
          text: `Monthly budget status (${timeframe.kind === 'month' ? timeframe.label : formatMonthLabel(ctx.month, ctx.prefs.locale)}):\n${lines.join('\n')}`,
          action: { label: 'Open Budgets', page: this.page },
        };
      },
    },
    {
      id: 'targets',
      name: 'Targets',
      page: 'Targets',
      keywords: [
        ['target', 5], ['targets', 5], ['alert', 3], ['alerts', 3],
        ['exceeded', 3], ['credit target', 5], ['spending limit', 4],
      ],
      howTo:
        'Targets track spending limits over a Daily, Monthly, Yearly, or Custom date range—including a dedicated "Credit" target for expenses marked "Paid by credit". When spending exceeds a target, you get a bell notification (and optional browser alert).',
      steps:
        'Step-by-step: How to create a Spending Target:\n1. Open Targets from the left sidebar and click "New target".\n2. Choose a Target category (any expense category, or "Credit").\n3. Select a Time period: Daily, Monthly, Yearly, or Custom date range.\n4. Enter your Spending limit and click "Create target".\n5. Optionally click "Enable alerts" at the top for browser notifications.',
      resolve(parsed, ctx) {
        const { items, targets, fmt } = ctx;
        const { intents, matchedCategories } = parsed;
        if (intents.isStepByStep || (intents.isHowTo && intents.isActionCreate)) {
          return { text: this.steps, action: { label: 'Open Targets', page: this.page } };
        }
        if (intents.isHowTo) {
          return { text: this.howTo, action: { label: 'Open Targets', page: this.page } };
        }
        if (!targets.length) {
          return {
            text: 'You have no spending targets set yet. Create one on the Targets page to track daily, monthly, yearly, or custom limits.',
            action: { label: 'Open Targets', page: this.page },
          };
        }
        const filtered = matchedCategories.length
          ? targets.filter((t) => matchedCategories.includes(t.category))
          : intents.isCredit
          ? targets.filter((t) => t.category === CREDIT_TARGET_CATEGORY)
          : targets;

        const list = filtered.length ? filtered : targets;
        const lines = list.map((t) => {
          const spentAmt = targetSpent(items, t);
          const range = targetRange(t);
          const pct = t.amount ? Math.round((spentAmt / t.amount) * 100) : 0;
          const status = spentAmt > t.amount ? `Over by ${fmt(spentAmt - t.amount)}` : `${fmt(t.amount - spentAmt)} left`;
          return `• ${targetCategoryLabel(t.category)} (${range.label}): ${fmt(spentAmt)} / ${fmt(t.amount)} (${pct}% · ${status})`;
        });
        return {
          text: `Your spending ${list.length === 1 ? 'target' : 'targets'}:\n${lines.join('\n')}`,
          action: { label: 'Open Targets', page: this.page },
        };
      },
    },
    {
      id: 'lending',
      name: 'Lending',
      page: 'Lending',
      keywords: [
        ['lend', 5], ['lending', 5], ['lent', 5], ['owe', 5], ['owes', 5],
        ['due', 5], ['dues', 5], ['overdue', 5], ['borrow', 4], ['borrowed', 4],
        ['return', 3], ['returned', 4], ['savings target', 4],
      ],
      howTo:
        'Lending & dues tracks money you lent out, who owes it, and the expected return date. You can also set a monthly savings target to get alerted if lending exceeds it, and mark records as returned when paid back.',
      steps:
        'Step-by-step: How to track Lending & Dues:\n1. Open Lending from the left sidebar and click "Add due".\n2. Enter the Person or organization, Amount lent, Lending date, Expected return date, and an optional Note.\n3. Click "Save due".\n4. When paid back, click "Mark returned" on the card.\n5. Optionally set a "Monthly savings target" at the top to get alerted if lending exceeds it.',
      resolve(parsed, ctx) {
        const { dues, monthlySavingsTargets, month, fmt, prefs } = ctx;
        const { intents, matchedPerson } = parsed;
        if (intents.isStepByStep || (intents.isHowTo && intents.isActionCreate)) {
          return { text: this.steps, action: { label: 'Open Lending', page: this.page } };
        }
        if (intents.isHowTo) {
          return { text: this.howTo, action: { label: 'Open Lending', page: this.page } };
        }
        if (matchedPerson) {
          const personDues = dues.filter((d) => d.person.toLowerCase() === matchedPerson.person.toLowerCase());
          const open = personDues.filter((d) => !d.returned);
          const openTotal = open.reduce((s, d) => s + d.amount, 0);
          const lines = personDues.map(
            (d) => `• ${fmt(d.amount)} (lent ${d.lentDate}, due ${d.dueDate}) — ${d.returned ? 'Returned' : 'Open'}`
          );
          return {
            text: `Lending records for ${matchedPerson.person} (${open.length ? `${fmt(openTotal)} open` : 'all returned'}):\n${lines.join('\n')}`,
            action: { label: 'Open Lending', page: this.page },
          };
        }
        if (!dues.length) {
          return {
            text: 'You have no lending records yet. Add one on the Lending page to track amounts and due dates.',
            action: { label: 'Open Lending', page: this.page },
          };
        }
        const today = localDateKey();
        const openDues = dues.filter((d) => !d.returned);
        const overdue = openDues.filter((d) => d.dueDate < today);
        const totalOpen = openDues.reduce((s, d) => s + d.amount, 0);
        const ym = getMonthKey(month);
        const savingsTarget = monthlySavingsTargets?.[ym];
        const savingsNote = savingsTarget ? `\nMonthly savings target (${formatMonthLabel(month, prefs.locale)}): ${fmt(savingsTarget)}.` : '';

        if (!openDues.length) {
          return {
            text: `All ${dues.length} lending records have been marked as returned!${savingsNote}`,
            action: { label: 'Open Lending', page: this.page },
          };
        }
        const lines = openDues.slice(0, 5).map((d) => {
          const status = d.dueDate < today ? 'Overdue' : `Due ${d.dueDate}`;
          return `• ${d.person}: ${fmt(d.amount)} (${status})`;
        });
        return {
          text: `You have ${openDues.length} open lending ${openDues.length === 1 ? 'record' : 'records'} totaling ${fmt(totalOpen)}${overdue.length ? ` (${overdue.length} overdue)` : ''}:\n${lines.join('\n')}${savingsNote}`,
          action: { label: 'Open Lending', page: this.page },
        };
      },
    },
    {
      id: 'purses',
      name: 'Purses',
      page: 'Purses',
      keywords: [
        ['purse', 5], ['purses', 5], ['set aside', 4], ['piggy', 4], ['fund', 3], ['funds', 3],
      ],
      howTo:
        'Purses let you set money aside for future costs. Contributing to a purse counts in your monthly expenses, and when you later pay an expense from that purse, it deducts from the purse balance without double-counting your monthly spending.',
      steps:
        'Step-by-step: How to use Purses:\n1. Open Purses from the left sidebar and create a new purse with a name and optional goal.\n2. Add a contribution to fund the purse.\n3. Later, when adding an Expense in "Add entry", select that purse under "Pay from a purse".\n4. The expense is deducted from the purse balance without counting twice in monthly spending.',
      resolve(parsed, ctx) {
        const { purses, items, fmt } = ctx;
        const { intents, matchedPurse } = parsed;
        if (intents.isStepByStep || (intents.isHowTo && intents.isActionCreate)) {
          return { text: this.steps, action: { label: 'Open Purses', page: this.page } };
        }
        if (intents.isHowTo) {
          return { text: this.howTo, action: { label: 'Open Purses', page: this.page } };
        }
        if (matchedPurse) {
          const bal = purseBalance(items, matchedPurse.id);
          const goal = matchedPurse.targetAmount ? ` against a goal of ${fmt(matchedPurse.targetAmount)}` : '';
          return {
            text: `Purse "${matchedPurse.name}" currently has ${fmt(bal)}${goal}.`,
            action: { label: 'Open Purses', page: this.page },
          };
        }
        if (!purses.length) {
          return {
            text: 'You have not created any purses yet. Visit the Purses page to set money aside for future expenses.',
            action: { label: 'Open Purses', page: this.page },
          };
        }
        const total = purses.reduce((s, p) => s + purseBalance(items, p.id), 0);
        const lines = purses.map((p) => {
          const bal = purseBalance(items, p.id);
          return `• ${p.name}: ${fmt(bal)}${p.targetAmount ? ` (goal: ${fmt(p.targetAmount)})` : ''}`;
        });
        return {
          text: `You have ${purses.length} ${purses.length === 1 ? 'purse' : 'purses'} totaling ${fmt(total)}:\n${lines.join('\n')}`,
          action: { label: 'Open Purses', page: this.page },
        };
      },
    },
    {
      id: 'income-sources',
      name: 'Income sources',
      page: 'Income sources',
      keywords: [
        ['income source', 5], ['income sources', 5], ['source', 3], ['sources', 3],
        ['subfield', 4], ['sub-field', 4], ['expected income', 4], ['salary', 3], ['tuition', 3],
      ],
      howTo:
        'Income sources organize where your money comes from (such as Salary or Tuition), with optional sub-fields for individual clients or students and expected amounts that trigger a reminder when a matching income entry is recorded.',
      steps:
        'Step-by-step: How to add an Income source:\n1. Open Income sources from the left sidebar and click "Add source".\n2. Enter a Source name (e.g., "Tuition" or "Salary") and Expected amount.\n3. Optionally click "Add sub-field" to add individual clients or students with their own expected amounts.\n4. Click "Save source". You can now pick this source when adding Income entries.',
      resolve(parsed, ctx) {
        const { incomeSources, items, fmt } = ctx;
        const { intents, matchedIncomeSource, timeframe } = parsed;
        if (intents.isStepByStep || (intents.isHowTo && intents.isActionCreate)) {
          return { text: this.steps, action: { label: 'Open Income sources', page: this.page } };
        }
        if (intents.isHowTo) {
          return { text: this.howTo, action: { label: 'Open Income sources', page: this.page } };
        }
        if (matchedIncomeSource) {
          const scoped = filterByTimeframe(items, timeframe).filter(
            (x) => x.type === 'income' && x.sourceId === matchedIncomeSource.id
          );
          const received = scoped.reduce((s, x) => s + x.amount, 0);
          return {
            text: `Income source "${matchedIncomeSource.name}" has an expected amount of ${fmt(matchedIncomeSource.expectedAmount)} (${matchedIncomeSource.subfields?.length || 0} sub-fields). Received in ${timeframe.label}: ${fmt(received)}.`,
            action: { label: 'Open Income sources', page: this.page },
          };
        }
        if (!incomeSources.length) {
          return {
            text: 'You have not added any income sources yet. Add one on the Income sources page before recording income entries.',
            action: { label: 'Open Income sources', page: this.page },
          };
        }
        const lines = incomeSources.map(
          (s) => `• ${s.name}: expected ${fmt(s.expectedAmount)}${s.subfields?.length ? ` (${s.subfields.length} sub-fields)` : ''}`
        );
        return {
          text: `Your ${incomeSources.length} income ${incomeSources.length === 1 ? 'source' : 'sources'}:\n${lines.join('\n')}`,
          action: { label: 'Open Income sources', page: this.page },
        };
      },
    },
    {
      id: 'categories',
      name: 'Expense categories',
      page: 'Expense categories',
      keywords: [
        ['category', 4], ['categories', 4], ['reorder', 4], ['rename', 4], ['drag', 3],
      ],
      howTo:
        'On the Expense categories page, you can create new categories, rename existing ones (which updates past transactions, budgets, and targets), and drag or use arrows to reorder how they appear in dropdowns.',
      steps:
        'Step-by-step: How to manage Expense categories:\n1. Open Expense categories from the left sidebar.\n2. Click "New category" to add one.\n3. Drag the handle (or use the up/down arrows) to reorder categories.\n4. Click the pencil icon to rename a category across past entries, budgets, and targets.',
      resolve(parsed, ctx) {
        const { categories } = ctx;
        if (parsed.intents.isStepByStep || (parsed.intents.isHowTo && parsed.intents.isActionCreate)) {
          return { text: this.steps, action: { label: 'Open Expense categories', page: this.page } };
        }
        if (parsed.intents.isHowTo) {
          return { text: this.howTo, action: { label: 'Open Expense categories', page: this.page } };
        }
        return {
          text: `You have ${categories.length} expense categories in this order:\n${categories.map((c, i) => `${i + 1}. ${c}`).join('\n')}`,
          action: { label: 'Open Expense categories', page: this.page },
        };
      },
    },
    {
      id: 'reports',
      name: 'Reports',
      page: 'Reports',
      keywords: [
        ['report', 5], ['reports', 5], ['csv', 5], ['export csv', 6], ['monthly snapshot', 5],
      ],
      howTo:
        'Reports gives you a monthly snapshot of Money In, Money Out, Net Change, and spending by category, along with an "Export CSV" button for your spreadsheet.',
      steps:
        'Step-by-step: How to use Reports:\n1. Open Reports from the left sidebar.\n2. Use the month arrows (< >) to choose the month to review.\n3. Inspect Money in, Money out, Net change, and category bars.\n4. Click "Export CSV" to download that month\'s entries as a CSV file.',
      resolve(parsed, ctx) {
        const { items, fmt } = ctx;
        const { intents, timeframe } = parsed;
        if (intents.isStepByStep) {
          return { text: this.steps, action: { label: 'Open Reports', page: this.page } };
        }
        if (intents.isHowTo || /\bcsv\b/.test(parsed.q)) {
          return { text: this.howTo, action: { label: 'Open Reports', page: this.page } };
        }
        const scoped = filterByTimeframe(items, timeframe);
        const income = scoped.filter((x) => x.type === 'income').reduce((s, x) => s + x.amount, 0);
        const expenses = scoped.filter(isMonthlyExpense);
        const spent = expenses.reduce((s, x) => s + x.amount, 0);
        const cats = getCategoryTotals(expenses)
          .slice(0, 5)
          .map(([c, v]) => `• ${c}: ${fmt(v)}`);
        return {
          text: `Report for ${timeframe.label}:\n• Money in: ${fmt(income)}\n• Money out: ${fmt(spent)}\n• Net change: ${fmt(income - spent)}${cats.length ? `\n\nBy category:\n${cats.join('\n')}` : ''}`,
          action: { label: 'Open Reports', page: this.page },
        };
      },
    },
    {
      id: 'settings',
      name: 'Settings',
      page: 'Settings',
      keywords: [
        ['setting', 4], ['settings', 4], ['currency', 5], ['locale', 5], ['format', 3],
        ['backup', 5], ['backups', 5], ['json', 5], ['import', 4], ['export', 3],
        ['mfa', 5], ['2fa', 5], ['two factor', 5], ['security', 4], ['avatar', 4],
        ['tour', 4], ['reset', 4], ['sign out', 4], ['logout', 4], ['sync', 4],
        ['privacy', 4], ['encrypt', 4], ['password', 4], ['storage', 4], ['file', 3],
      ],
      howTo:
        'Settings lets you change Currency and Date/Number format, manage local JSON Backups (Export/Import), set up 2FA/MFA and your Avatar, replay the App Tour, or Sign out. Personal Ledger stores data in your selected local JSON file (with an IndexedDB working copy in browsers without direct file access) and does not sync across devices.',
      steps:
        'Step-by-step: Backups & Settings:\n1. Open Settings from the bottom of the left sidebar.\n2. Under Preferences, choose your Currency and Date/Number format.\n3. Under Data & backups, click "Export backup" to download a JSON file, or "Import backup" to restore/merge a saved JSON file.\n4. Under Account security, you can manage 2FA/MFA or Sign out.',
      resolve(parsed, ctx) {
        const { prefs } = ctx;
        const { q, intents } = parsed;
        if (intents.isStepByStep) {
          return { text: this.steps, action: { label: 'Open Settings', page: this.page } };
        }
        if (/\b(backup|json|import|export)\b/.test(q)) {
          return {
            text: 'To export or import a JSON backup, open Settings → Data & backups. Backups include entries, categories, budgets, targets, lending records, monthly savings targets, purses, income sources, preferences, and receipts.',
            action: { label: 'Open Settings', page: this.page },
          };
        }
        if (/\b(currency|locale|format)\b/.test(q)) {
          return {
            text: `Your current display settings are Currency: ${prefs.currency} and Format locale: ${prefs.locale}. You can change them under Settings → Preferences.`,
            action: { label: 'Open Settings', page: this.page },
          };
        }
        if (/\b(sync|cloud|encrypt|password|privacy|storage|file|device)\b/.test(q)) {
          return {
            text: 'Personal Ledger is local-first: your account records and ledger data are saved in your selected local JSON file (with an IndexedDB working copy in browsers without direct file access). Data does not sync between devices, and there is no cloud storage or password recovery.',
            action: { label: 'Open Settings', page: this.page },
          };
        }
        return {
          text: this.howTo,
          action: { label: 'Open Settings', page: this.page },
        };
      },
    },
    {
      id: 'notifications',
      name: 'Notifications',
      page: 'Targets',
      keywords: [
        ['notification', 5], ['notifications', 5], ['notice', 4], ['notices', 4],
        ['bell', 4], ['unread', 4], ['reminder', 4], ['reminders', 4],
      ],
      howTo:
        'The bell icon in the top-right bar shows alerts for exceeded spending targets, overdue lending payments, lending above your monthly savings target, and matching expected income.',
      resolve(parsed, ctx) {
        const { notices = [] } = ctx;
        if (parsed.intents.isHowTo) {
          return { text: this.howTo, action: { label: 'Open Targets', page: 'Targets' } };
        }
        if (!notices.length) {
          return { text: 'You have no notifications right now — you’re all caught up!' };
        }
        const unread = notices.filter((n) => !n.read).length;
        const lines = notices.slice(0, 4).map((n) => `• ${n.title}: ${n.body}`);
        return {
          text: `You have ${notices.length} ${notices.length === 1 ? 'notification' : 'notifications'} (${unread} unread):\n${lines.join('\n')}`,
        };
      },
    },
  ];
}

const APP_MODULES = buildModuleRegistry();

function scoreModule(mod, parsed) {
  let score = 0;
  const { q, tokens, matchedCategories, matchedPurse, matchedPerson, matchedIncomeSource, intents, amountFilter } = parsed;

  for (const [kw, weight] of mod.keywords) {
    if (kw.includes(' ')) {
      if (q.includes(kw)) score += weight;
    } else if (tokens.includes(kw) || q.includes(kw)) {
      score += weight;
    }
  }

  if (mod.id === 'purses' && matchedPurse) score += 8;
  if (mod.id === 'lending' && matchedPerson) score += 8;
  if (mod.id === 'income-sources' && matchedIncomeSource) score += 7;
  if (mod.id === 'budgets' && matchedCategories.length && /\b(budget|limit|left|remaining|over)\b/.test(q)) score += 7;
  if (mod.id === 'targets' && (matchedCategories.length || intents.isCredit) && /\b(target|alert)\b/.test(q)) score += 7;
  if (mod.id === 'transactions' && (matchedCategories.length || amountFilter || intents.isCredit || intents.isRecurring || intents.isReceipt)) {
    score += 5;
  }
  if (mod.id === 'analytics' && (intents.isCompare || intents.isAverage)) score += 6;
  if (mod.id === 'overview' && (intents.wantsExpense || intents.wantsIncome) && !matchedCategories.length && !amountFilter && !intents.isList) {
    score += 2;
  }

  return score;
}

export const QUICK_PROMPTS = [
  "This month's summary",
  'Top spending category',
  'Budget status',
  'Who owes me?',
  'Compare with last month',
];

export function answerLedgerQuery(rawQuery, context) {
  const query = String(rawQuery || '').trim();
  if (!query) {
    return {
      text: 'Ask me anything about your ledger — spending, budgets, targets, lending, purses, analytics, or how any feature works.',
    };
  }

  const parsed = parseQuery(query, context);

  // Friendly greeting
  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(parsed.q) && parsed.tokens.length <= 3) {
    const overviewMod = APP_MODULES.find((m) => m.id === 'overview');
    return overviewMod.resolve({ ...parsed, intents: { ...parsed.intents, isHowTo: false } }, context);
  }

  // Score all app modules and pick the best match
  const ranked = APP_MODULES
    .map((mod) => ({ mod, score: scoreModule(mod, parsed) }))
    .sort((a, b) => b.score - a.score);

  if (ranked[0].score > 0) {
    const result = ranked[0].mod.resolve(parsed, context);
    return { ...result, moduleId: ranked[0].mod.id };
  }

  // Follow-up support: if the user didn't name a module (e.g. "describe the process step by step",
  // "tell me more", "what about last month?"), resolve against the previous module in the conversation
  if (context.lastModuleId) {
    const prevMod = APP_MODULES.find((m) => m.id === context.lastModuleId);
    const isFollowUp =
      parsed.intents.isStepByStep ||
      parsed.intents.isHowTo ||
      parsed.timeframe.explicit ||
      /\b(more|detail|details|explain|that|it|this|them|why|how)\b/.test(parsed.q);
    if (prevMod && isFollowUp) {
      const result = prevMod.resolve(parsed, context);
      return { ...result, moduleId: prevMod.id };
    }
  }

  // No explicit module keyword matched: search across live transactions, dues, purses, and income sources
  const txModule = APP_MODULES.find((m) => m.id === 'transactions');
  if (parsed.meaningfulTokens.length > 0) {
    const txResult = txModule.resolve({ ...parsed, timeframe: parsed.timeframe.explicit ? parsed.timeframe : { kind: 'all', label: 'all time', explicit: false } }, context);
    if (!txResult.text.startsWith('No matching entries found')) {
      return { ...txResult, moduleId: 'transactions' };
    }
  }

  return {
    text: `I couldn't find a direct match for "${query}". I can search across any module in Personal Ledger — try asking about Overview, Analytics, Transactions, Budgets, Targets, Lending, Purses, Income sources, Categories, Reports, or Settings.`,
  };
}
