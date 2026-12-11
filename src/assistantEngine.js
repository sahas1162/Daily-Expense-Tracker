import { isMonthlyExpense, purseBalance } from './purses.js';
import {
  CREDIT_TARGET_CATEGORY,
  localDateKey,
  targetCategoryLabel,
  targetRange,
  targetSpent,
} from './targets.js';

const monthId = (d) => String(d || '').slice(0, 7);

function formatMonthLabel(date, locale) {
  return new Intl.DateTimeFormat(locale || 'en', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function getMonthMetrics(items, monthDate) {
  const ym = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`;
  const visibleMonth = items.filter((x) => monthId(x.date) === ym);
  const incomeEntries = visibleMonth.filter((x) => x.type === 'income');
  const countedExpenses = visibleMonth.filter(isMonthlyExpense);
  const income = incomeEntries.reduce((sum, x) => sum + x.amount, 0);
  const spent = countedExpenses.reduce((sum, x) => sum + x.amount, 0);
  const balance = income - spent;
  return { ym, visibleMonth, incomeEntries, countedExpenses, income, spent, balance };
}

function getCategoryTotals(countedExpenses) {
  const totals = new Map();
  for (const item of countedExpenses) {
    if (item.purseContribution) continue;
    const cat = item.category || 'Other';
    totals.set(cat, (totals.get(cat) || 0) + item.amount);
  }
  return [...totals.entries()].sort((a, b) => b[1] - a[1]);
}

function findMatchingCategory(query, categories) {
  const q = query.toLowerCase();
  return categories.find((cat) => {
    const lower = cat.toLowerCase();
    if (q.includes(lower)) return true;
    const words = lower.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
    return words.some((w) => q.includes(w));
  });
}

function extractSearchTerm(query) {
  const patterns = [
    /(?:search|find|look up|lookup|show)\s+(?:for\s+)?(?:expenses?|transactions?|entries?)?\s*(?:for|on|about|matching)?\s*["']?([a-z0-9\s&'-]{2,40})["']?$/i,
    /(?:spent|spend)\s+(?:on|at|for)\s+["']?([a-z0-9\s&'-]{2,40})["']?$/i,
  ];
  for (const re of patterns) {
    const match = query.match(re);
    if (match?.[1]) {
      const cleaned = match[1]
        .trim()
        .replace(/\b(this month|today|lately|recently|total|much)\b/gi, '')
        .trim();
      if (cleaned.length >= 2) return cleaned;
    }
  }
  return '';
}

export const QUICK_PROMPTS = [
  "This month's summary",
  'Top spending category',
  'Budget status',
  'Who owes me?',
  'Help & backups',
];

export function answerLedgerQuery(rawQuery, context) {
  const query = String(rawQuery || '').trim();
  if (!query) {
    return {
      text: 'Ask me anything about your spending, budgets, targets, lending, purses, or how to use Personal Ledger.',
    };
  }

  const q = query.toLowerCase();
  const {
    items = [],
    budgets = [],
    categories = [],
    targets = [],
    dues = [],
    purses = [],
    incomeSources = [],
    month = new Date(),
    prefs = { currency: 'INR', locale: 'en-IN' },
    fmt,
  } = context;

  const monthLabel = formatMonthLabel(month, prefs.locale);
  const { countedExpenses, incomeEntries, income, spent, balance } = getMonthMetrics(items, month);
  const categoryTotals = getCategoryTotals(countedExpenses);
  const today = localDateKey();

  // 1. Greeting
  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(q)) {
    return {
      text: `Hello! For ${monthLabel}, you've recorded ${fmt(income)} in income and ${fmt(spent)} in expenses (balance: ${fmt(balance)}). What would you like to check?`,
      action: { label: 'View Overview', page: 'Overview' },
    };
  }

  // 2. Help / How-to / Privacy / Backup / Local-first questions
  if (
    /\b(help|how to|how do i|backup|export|import|json|csv|sync|encrypt|privacy|password|storage|file)\b/.test(q)
  ) {
    if (/\b(backup|export|import|json)\b/.test(q)) {
      return {
        text: 'To export or import a JSON backup, open Settings → Data & backups. Backups include your transactions, categories, budgets, targets, lending records, purses, income sources, preferences, and receipt attachments. You can also export a CSV from the Transactions or Reports page.',
        action: { label: 'Open Settings', page: 'Settings' },
      };
    }
    if (/\b(csv)\b/.test(q)) {
      return {
        text: 'You can export your visible month or filtered activity as a CSV file using the "Export CSV" button on the Transactions or Reports page.',
        action: { label: 'Open Transactions', page: 'Transactions' },
      };
    }
    if (/\b(sync|cloud|encrypt|password|privacy|storage|file|device)\b/.test(q)) {
      return {
        text: 'Personal Ledger is local-first: your account records and ledger data are stored in your selected local JSON file (with an IndexedDB working copy in browsers without direct file access). Data does not sync between devices, and there is no cloud storage or password recovery.',
        action: { label: 'Open Settings', page: 'Settings' },
      };
    }
    return {
      text: 'I can help you inspect your ledger or navigate the app! Try asking:\n• "This month\'s summary"\n• "How much did I spend on Food & drink?"\n• "Budget status" or "Spending targets"\n• "Who owes me?" or "Purse balances"\n• "Biggest expense" or "How do I export a backup?"',
    };
  }

  // 3. Purses
  if (/\b(purse|purses|saved aside|set aside)\b/.test(q)) {
    if (!purses.length) {
      return {
        text: 'You have not created any purses yet. Purses let you set money aside for future costs and pay expenses from that balance without counting them twice.',
        action: { label: 'Open Purses', page: 'Purses' },
      };
    }
    const lines = purses.map((p) => {
      const bal = purseBalance(items, p.id);
      const targetPart = p.targetAmount ? ` (goal: ${fmt(p.targetAmount)})` : '';
      return `• ${p.name}: ${fmt(bal)}${targetPart}`;
    });
    const totalPurse = purses.reduce((sum, p) => sum + purseBalance(items, p.id), 0);
    return {
      text: `You have ${purses.length} ${purses.length === 1 ? 'purse' : 'purses'} with a combined balance of ${fmt(totalPurse)}:\n${lines.join('\n')}`,
      action: { label: 'Open Purses', page: 'Purses' },
    };
  }

  // 4. Lending & Dues
  if (/\b(lend|lent|owe|owes|due|dues|borrow|borrowed|return)\b/.test(q)) {
    const openDues = dues.filter((d) => !d.returned);
    if (!dues.length) {
      return {
        text: 'You have no lending records yet. You can track money lent out and expected return dates on the Lending page.',
        action: { label: 'Open Lending', page: 'Lending' },
      };
    }
    if (!openDues.length) {
      return {
        text: `All ${dues.length} lending records have been marked as returned!`,
        action: { label: 'Open Lending', page: 'Lending' },
      };
    }
    const totalOpen = openDues.reduce((sum, d) => sum + d.amount, 0);
    const overdue = openDues.filter((d) => d.dueDate < today);
    const lines = openDues.slice(0, 5).map((d) => {
      const status = d.dueDate < today ? 'Overdue' : `Due ${d.dueDate}`;
      return `• ${d.person}: ${fmt(d.amount)} (${status})`;
    });
    const extra = openDues.length > 5 ? `\n…and ${openDues.length - 5} more.` : '';
    return {
      text: `You have ${openDues.length} open lending ${openDues.length === 1 ? 'record' : 'records'} totaling ${fmt(totalOpen)}${overdue.length ? ` (${overdue.length} overdue)` : ''}:\n${lines.join('\n')}${extra}`,
      action: { label: 'Open Lending', page: 'Lending' },
    };
  }

  // 5. Targets & Credit spending
  if (/\b(target|targets|credit|credit card)\b/.test(q)) {
    if (/\b(credit|credit card)\b/.test(q) && !/\btarget\b/.test(q)) {
      const creditExpenses = countedExpenses.filter((x) => x.paidByCredit === true);
      const creditTotal = creditExpenses.reduce((sum, x) => sum + x.amount, 0);
      return {
        text: `In ${monthLabel}, you recorded ${creditExpenses.length} credit ${creditExpenses.length === 1 ? 'expense' : 'expenses'} totaling ${fmt(creditTotal)}.`,
        action: { label: 'View Targets', page: 'Targets' },
      };
    }
    if (!targets.length) {
      return {
        text: 'You have no spending targets set yet. You can create daily, monthly, yearly, or custom-range targets on the Targets page.',
        action: { label: 'Open Targets', page: 'Targets' },
      };
    }
    const lines = targets.map((t) => {
      const spentAmt = targetSpent(items, t);
      const range = targetRange(t);
      const pct = t.amount ? Math.round((spentAmt / t.amount) * 100) : 0;
      const status = spentAmt > t.amount ? `Over by ${fmt(spentAmt - t.amount)}` : `${fmt(t.amount - spentAmt)} left`;
      return `• ${targetCategoryLabel(t.category)} (${range.label}): ${fmt(spentAmt)} / ${fmt(t.amount)} (${pct}% · ${status})`;
    });
    return {
      text: `Here are your ${targets.length} spending ${targets.length === 1 ? 'target' : 'targets'}:\n${lines.join('\n')}`,
      action: { label: 'Open Targets', page: 'Targets' },
    };
  }

  // 6. Specific category spending
  const matchedCategory = findMatchingCategory(q, categories);
  if (matchedCategory && /\b(spend|spent|much|total|budget|left|remaining|category)\b/.test(q)) {
    const catTotal = countedExpenses
      .filter((x) => !x.purseContribution && x.category === matchedCategory)
      .reduce((sum, x) => sum + x.amount, 0);
    const budget = budgets.find((b) => b.name === matchedCategory);
    if (budget) {
      const diff = budget.limit - catTotal;
      const status =
        diff >= 0
          ? `${fmt(diff)} remaining of your ${fmt(budget.limit)} monthly budget`
          : `over your ${fmt(budget.limit)} monthly budget by ${fmt(Math.abs(diff))}`;
      return {
        text: `In ${monthLabel}, you spent ${fmt(catTotal)} on ${matchedCategory} (${status}).`,
        action: { label: 'Open Budgets', page: 'Budgets' },
      };
    }
    return {
      text: `In ${monthLabel}, you spent ${fmt(catTotal)} on ${matchedCategory}.`,
      action: { label: 'View Transactions', page: 'Transactions' },
    };
  }

  // 7. Budgets overview
  if (/\b(budget|budgets|limit|limits|over budget)\b/.test(q)) {
    if (!budgets.length) {
      return {
        text: 'You have no monthly budgets configured yet. You can add category limits on the Budgets page.',
        action: { label: 'Open Budgets', page: 'Budgets' },
      };
    }
    const lines = budgets.map((b) => {
      const catTotal = countedExpenses
        .filter((x) => !x.purseContribution && x.category === b.name)
        .reduce((sum, x) => sum + x.amount, 0);
      const pct = b.limit ? Math.round((catTotal / b.limit) * 100) : 0;
      const state = catTotal > b.limit ? `Over by ${fmt(catTotal - b.limit)}` : `${fmt(b.limit - catTotal)} left`;
      return `• ${b.name}: ${fmt(catTotal)} / ${fmt(b.limit)} (${pct}% · ${state})`;
    });
    return {
      text: `Monthly budget status for ${monthLabel}:\n${lines.join('\n')}`,
      action: { label: 'Open Budgets', page: 'Budgets' },
    };
  }

  // 8. Top / biggest / highest spending or category
  if (/\b(top|biggest|largest|highest|most)\b/.test(q)) {
    if (/\b(category|categories|where)\b/.test(q)) {
      if (!categoryTotals.length) {
        return {
          text: `No category expenses recorded for ${monthLabel} yet.`,
        };
      }
      const top3 = categoryTotals
        .slice(0, 3)
        .map(([cat, total], idx) => `${idx + 1}. ${cat}: ${fmt(total)}`);
      return {
        text: `Your top spending ${categoryTotals.length === 1 ? 'category' : 'categories'} in ${monthLabel}:\n${top3.join('\n')}`,
        action: { label: 'View Analytics', page: 'Analytics' },
      };
    }
    if (!countedExpenses.length) {
      return { text: `No expenses recorded in ${monthLabel} yet.` };
    }
    const sorted = [...countedExpenses].sort((a, b) => b.amount - a.amount);
    const top = sorted[0];
    return {
      text: `Your largest expense in ${monthLabel} was "${top.title}" for ${fmt(top.amount)} (${top.category || 'Other'}, ${top.date}).`,
      action: { label: 'View Transactions', page: 'Transactions' },
    };
  }

  // 9. Today's spending
  if (/\b(today|today's)\b/.test(q)) {
    const todayExpenses = items.filter((x) => isMonthlyExpense(x) && x.date === today);
    const todayTotal = todayExpenses.reduce((sum, x) => sum + x.amount, 0);
    if (!todayExpenses.length) {
      return { text: `You have no expenses recorded for today (${today}).` };
    }
    const list = todayExpenses.slice(0, 4).map((x) => `• ${x.title}: ${fmt(x.amount)}`);
    return {
      text: `Today (${today}), you spent ${fmt(todayTotal)} across ${todayExpenses.length} ${todayExpenses.length === 1 ? 'entry' : 'entries'}:\n${list.join('\n')}`,
    };
  }

  // 10. Recurring expenses
  if (/\b(recurring|subscription|subscriptions|monthly bills|repeat)\b/.test(q)) {
    const recurring = items.filter((x) => x.type === 'expense' && x.recurring);
    if (!recurring.length) {
      return {
        text: 'No expenses are marked as "Repeat monthly" yet.',
      };
    }
    const total = recurring.reduce((sum, x) => sum + x.amount, 0);
    const list = recurring.slice(0, 5).map((x) => `• ${x.title}: ${fmt(x.amount)} (${x.category})`);
    return {
      text: `You have ${recurring.length} recurring ${recurring.length === 1 ? 'expense' : 'expenses'} totaling ${fmt(total)}:\n${list.join('\n')}`,
      action: { label: 'View Transactions', page: 'Transactions' },
    };
  }

  // 11. Income & Income sources
  if (/\b(income|earn|earned|salary|sources?)\b/.test(q)) {
    if (/\bsources?\b/.test(q)) {
      if (!incomeSources.length) {
        return {
          text: 'You have not added any income sources yet. Add them on the Income sources page.',
          action: { label: 'Open Income sources', page: 'Income sources' },
        };
      }
      const list = incomeSources.map((s) => `• ${s.name}: expected ${fmt(s.expectedAmount)}`);
      return {
        text: `Your ${incomeSources.length} configured income ${incomeSources.length === 1 ? 'source' : 'sources'}:\n${list.join('\n')}`,
        action: { label: 'Open Income sources', page: 'Income sources' },
      };
    }
    return {
      text: `In ${monthLabel}, your total income is ${fmt(income)} across ${incomeEntries.length} ${incomeEntries.length === 1 ? 'entry' : 'entries'}.`,
      action: { label: 'View Reports', page: 'Reports' },
    };
  }

  // 12. Recent transactions
  if (/\b(recent|latest|last)\b/.test(q)) {
    const recent = [...items]
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0))
      .slice(0, 5);
    if (!recent.length) {
      return { text: 'No transactions recorded yet.' };
    }
    const list = recent.map(
      (x) => `• ${x.date} · ${x.title}: ${x.type === 'income' ? '+' : '−'}${fmt(x.amount)}`
    );
    return {
      text: `Your ${recent.length} most recent entries:\n${list.join('\n')}`,
      action: { label: 'Open Transactions', page: 'Transactions' },
    };
  }

  // 13. Monthly summary / Balance / Total spent
  if (/\b(summary|overview|balance|spent|spend|total|month|report)\b/.test(q)) {
    const topCat = categoryTotals[0];
    const topLine = topCat ? `\nTop category: ${topCat[0]} (${fmt(topCat[1])}).` : '';
    return {
      text: `Summary for ${monthLabel}:\n• Income: ${fmt(income)} (${incomeEntries.length} entries)\n• Spent: ${fmt(spent)} (${countedExpenses.length} expenses)\n• Net balance: ${fmt(balance)}${topLine}`,
      action: { label: 'Open Reports', page: 'Reports' },
    };
  }

  // 14. Keyword search across transactions
  const term = extractSearchTerm(query) || (query.length <= 24 ? query : '');
  if (term) {
    const needle = term.toLowerCase();
    const matches = items.filter((x) =>
      `${x.title || ''} ${x.category || ''} ${x.sourceName || ''} ${x.note || ''}`
        .toLowerCase()
        .includes(needle)
    );
    if (matches.length) {
      const total = matches.reduce((sum, x) => sum + x.amount, 0);
      const list = matches
        .slice(0, 4)
        .map((x) => `• ${x.date} · ${x.title}: ${fmt(x.amount)}`);
      const extra = matches.length > 4 ? `\n…and ${matches.length - 4} more.` : '';
      return {
        text: `Found ${matches.length} ${matches.length === 1 ? 'entry' : 'entries'} matching "${term}" (total ${fmt(total)}):\n${list.join('\n')}${extra}`,
        action: { label: 'Search in Transactions', page: 'Transactions' },
      };
    }
  }

  // 15. Fallback
  return {
    text: `I couldn't find a direct match for "${query}" in your ledger. Try asking about your monthly summary, top spending category, budgets, targets, lending dues, purses, or backups.`,
  };
}
