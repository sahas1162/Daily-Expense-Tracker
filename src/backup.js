import { CREDIT_TARGET_CATEGORY } from './targets.js';

export const BACKUP_FORMAT = 'personal-ledger-local-backup';
const LEGACY_BACKUP_FORMAT = 'daylight-local-backup';
export const BACKUP_VERSION = 1;

export function createBackup({ transactions, budgets, categories, targets = [], incomeSources = [], dues = [], monthlySavingsTargets = {}, purses = [], preferences }) {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: { transactions, budgets, categories, targets, incomeSources, dues, monthlySavingsTargets, purses, preferences },
  };
}

export function parseBackup(text) {
  let backup;
  try { backup = JSON.parse(text); }
  catch { throw new Error('This file is not valid JSON.'); }
  if (![BACKUP_FORMAT, LEGACY_BACKUP_FORMAT].includes(backup?.format) || backup?.version !== BACKUP_VERSION) {
    throw new Error('This is not a supported Personal Ledger backup file.');
  }
  const data = backup.data;
  if (!data || !Array.isArray(data.transactions) || !Array.isArray(data.budgets) || !Array.isArray(data.categories) || !data.preferences) {
    throw new Error('The backup is missing one or more required data sections.');
  }

  const categories = data.categories.map((name) => {
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 32) throw new Error('The backup contains an invalid category name.');
    return name.trim();
  });
  if (!categories.length || new Set(categories.map((name) => name.toLocaleLowerCase())).size !== categories.length) {
    throw new Error('The backup must contain unique categories.');
  }
  const categorySet = new Set(categories);
  const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(new Date(`${value}T00:00:00Z`).getTime()) && new Date(`${value}T00:00:00Z`).toISOString().slice(0,10) === value;
  if (data.dues !== undefined && !Array.isArray(data.dues)) throw new Error('The backup contains invalid lending records.');
  const dueIds = new Set();
  const dues = (data.dues || []).map((item) => {
    if (!item || typeof item.id !== 'string' || !item.id || dueIds.has(item.id) || typeof item.person !== 'string' || !item.person.trim() || item.person.trim().length > 80 ||
      !Number.isFinite(item.amount) || item.amount <= 0 || !validDate(item.lentDate) || !validDate(item.dueDate) || item.dueDate < item.lentDate ||
      (item.returned !== undefined && typeof item.returned !== 'boolean') || (item.note !== undefined && (typeof item.note !== 'string' || item.note.length > 300))) {
      throw new Error('The backup contains an invalid lending record.');
    }
    dueIds.add(item.id);
    return { id:item.id, person:item.person.trim(), amount:item.amount, lentDate:item.lentDate, dueDate:item.dueDate, returned:item.returned===true,
      ...(typeof item.note==='string'&&item.note.trim()?{note:item.note.trim()}:{}), createdAt:Number.isFinite(item.createdAt)?item.createdAt:Date.now() };
  });
  const monthlySavingsTargets = {};
  if (data.monthlySavingsTargets !== undefined && (!data.monthlySavingsTargets || typeof data.monthlySavingsTargets !== 'object' || Array.isArray(data.monthlySavingsTargets))) {
    throw new Error('The backup contains invalid monthly savings targets.');
  }
  for (const [month, amount] of Object.entries(data.monthlySavingsTargets || {})) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !Number.isFinite(amount) || amount <= 0) throw new Error('The backup contains an invalid monthly savings target.');
    monthlySavingsTargets[month] = amount;
  }
  if (data.purses !== undefined && !Array.isArray(data.purses)) throw new Error('The backup contains invalid purses.');
  const purseIds = new Set();
  const purses = (data.purses || []).map((purse) => {
    if (!purse || typeof purse.id !== 'string' || !purse.id || purseIds.has(purse.id) || typeof purse.name !== 'string' || !purse.name.trim() || purse.name.trim().length > 50 || !Number.isFinite(purse.targetAmount) || purse.targetAmount <= 0) {
      throw new Error('The backup contains an invalid purse.');
    }
    purseIds.add(purse.id);
    return { id:purse.id, name:purse.name.trim(), targetAmount:purse.targetAmount, createdAt:Number.isFinite(purse.createdAt)?purse.createdAt:Date.now() };
  });
  if (new Set(purses.map((purse) => purse.name.toLocaleLowerCase())).size !== purses.length) throw new Error('The backup contains duplicate purse names.');
  const purseMap = new Map(purses.map((purse) => [purse.id, purse]));
  const incomeSources = (data.incomeSources || []).map((source) => {
    if (!source || typeof source.id !== 'string' || !source.id || typeof source.name !== 'string' || !source.name.trim() ||
      source.name.trim().length > 60 || !Number.isFinite(source.expectedAmount) || source.expectedAmount <= 0 || !Array.isArray(source.subfields)) {
      throw new Error('The backup contains an invalid income source.');
    }
    const subfields = source.subfields.map((field) => {
      if (!field || typeof field.id !== 'string' || !field.id || typeof field.name !== 'string' || !field.name.trim() ||
        field.name.trim().length > 60 || !Number.isFinite(field.expectedAmount) || field.expectedAmount <= 0) {
        throw new Error('The backup contains an invalid income sub-field.');
      }
      return { id:field.id, name:field.name.trim(), expectedAmount:field.expectedAmount };
    });
    if (new Set(subfields.map((field) => field.id)).size !== subfields.length ||
      new Set(subfields.map((field) => field.name.toLocaleLowerCase())).size !== subfields.length) {
      throw new Error('The backup contains duplicate income sub-fields.');
    }
    return { id:source.id, name:source.name.trim(), expectedAmount:source.expectedAmount, subfields };
  });
  if (new Set(incomeSources.map((source) => source.id)).size !== incomeSources.length ||
    new Set(incomeSources.map((source) => source.name.toLocaleLowerCase())).size !== incomeSources.length) {
    throw new Error('The backup contains duplicate income sources.');
  }
  const sourceMap = new Map(incomeSources.map((source) => [source.id, source]));

  const ids = new Set();
  const transactions = data.transactions.map((item) => {
    if (!item || typeof item.id !== 'string' || !item.id || ids.has(item.id) || !['expense', 'income'].includes(item.type) ||
      typeof item.title !== 'string' || !item.title.trim() || !Number.isFinite(item.amount) || item.amount <= 0 ||
      typeof item.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(item.date) ||
      new Date(`${item.date}T00:00:00Z`).toISOString().slice(0, 10) !== item.date ||
      (item.paidByCredit !== undefined && typeof item.paidByCredit !== 'boolean') ||
      (item.type === 'income' && item.paidByCredit !== undefined) ||
      (item.type === 'expense' && item.purseContribution !== true && !categorySet.has(item.category)) ||
      (item.purseContribution !== undefined && typeof item.purseContribution !== 'boolean') ||
      (item.purseContribution === true && (item.type !== 'expense' || typeof item.purseId !== 'string' || !purseMap.has(item.purseId))) ||
      (item.purseId !== undefined && (item.type !== 'expense' || typeof item.purseId !== 'string' || !purseMap.has(item.purseId))) ||
      (item.purseId !== undefined && item.paidByCredit === true) ||
      (item.type === 'income' && item.sourceId && !sourceMap.has(item.sourceId))) {
      throw new Error('The backup contains an invalid transaction.');
    }
    const source = item.type === 'income' && item.sourceId ? sourceMap.get(item.sourceId) : null;
    if (item.type === 'income' && item.subfieldId && !source?.subfields.some((field) => field.id === item.subfieldId)) {
      throw new Error('The backup contains an invalid income sub-field reference.');
    }
    ids.add(item.id);
    if (item.receipt && (typeof item.receipt.name !== 'string' || typeof item.receipt.data !== 'string' || !item.receipt.data.startsWith('data:'))) {
      throw new Error('The backup contains an invalid receipt attachment.');
    }
    return {
      id: item.id, type: item.type, title: item.title.trim(), amount: item.amount, date: item.date,
      ...(item.type === 'expense' && item.purseContribution !== true ? { category:item.category } : {}),
      ...(item.type === 'expense' && item.paidByCredit === true ? { paidByCredit:true } : {}),
      ...(item.type === 'expense' && item.purseId ? { purseId:item.purseId } : {}),
      ...(item.type === 'expense' && item.purseContribution === true ? { purseContribution:true } : {}),
      ...(item.type === 'income' && item.sourceId ? { sourceId:item.sourceId, sourceName:source.name,
        ...(item.subfieldId ? { subfieldId:item.subfieldId, subfieldName:source.subfields.find((field)=>field.id===item.subfieldId).name } : {}) } :
        item.type === 'income' && typeof item.sourceName === 'string' ? { sourceName:item.sourceName,
          ...(typeof item.subfieldName === 'string' ? { subfieldName:item.subfieldName } : {}) } : {}),
      note: typeof item.note === 'string' ? item.note : '',
      createdAt: Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
      ...(item.recurring ? { recurring: true } : {}), ...(item.receipt ? { receipt: item.receipt } : {}),
    };
  });
  const budgets = data.budgets.map((item) => {
    if (!item || typeof item.name !== 'string' || !categorySet.has(item.name) || !Number.isFinite(item.limit) || item.limit < 0) {
      throw new Error('The backup contains an invalid budget.');
    }
    return { name: item.name, limit: item.limit };
  });
  if (new Set(budgets.map((item) => item.name)).size !== budgets.length) throw new Error('The backup contains duplicate budgets.');

  const targets = (data.targets || []).map((item) => {
    const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0,10) === value;
    if (!item || typeof item.id !== 'string' || !item.id || typeof item.category !== 'string' || (item.category !== CREDIT_TARGET_CATEGORY && !categorySet.has(item.category)) ||
      !['daily','monthly','yearly','custom'].includes(item.period) || !Number.isFinite(item.amount) || item.amount <= 0 ||
      (item.period === 'custom' && (!validDate(item.startDate) || !validDate(item.endDate) || item.startDate > item.endDate))) {
      throw new Error('The backup contains an invalid spending target.');
    }
    return { id:item.id, category:item.category, period:item.period, amount:item.amount,
      ...(item.period==='custom'?{startDate:item.startDate,endDate:item.endDate}:{}) };
  });
  if (new Set(targets.map((item) => item.id)).size !== targets.length) throw new Error('The backup contains duplicate spending targets.');

  const preferences = data.preferences;
  if (typeof preferences.currency !== 'string' || typeof preferences.locale !== 'string') throw new Error('The backup contains invalid display settings.');
  try {
    new Intl.NumberFormat(preferences.locale, { style: 'currency', currency: preferences.currency });
  } catch { throw new Error('The backup contains an unsupported currency or locale.'); }
  return { exportedAt: backup.exportedAt || null, data: { transactions, budgets, categories, targets, incomeSources, dues, monthlySavingsTargets, purses, preferences: { currency: preferences.currency, locale: preferences.locale } } };
}

export function mergeBackup(current, incoming) {
  const ids = new Set(current.transactions.map((item) => item.id));
  const currentPurses = current.purses || [];
  const incomingPurseIds = new Map();
  const addedPurses = [];
  for (const purse of incoming.purses || []) {
    const existing = currentPurses.find((item) => item.id === purse.id || item.name.toLocaleLowerCase() === purse.name.toLocaleLowerCase()) ||
      addedPurses.find((item) => item.name.toLocaleLowerCase() === purse.name.toLocaleLowerCase());
    if (existing) incomingPurseIds.set(purse.id, existing.id);
    else { addedPurses.push(purse); incomingPurseIds.set(purse.id, purse.id); }
  }
  const categories = [...incoming.categories, ...current.categories.filter((name) => !incoming.categories.includes(name))];
  const budgetMap = new Map(current.budgets.map((item) => [item.name, item]));
  incoming.budgets.forEach((item) => budgetMap.set(item.name, item));
  const targetIds = new Set(current.targets.map((item) => item.id));
  return {
    categories,
    transactions: [...current.transactions, ...incoming.transactions.filter((item) => !ids.has(item.id)).map((item) => item.purseId ? { ...item, purseId:incomingPurseIds.get(item.purseId) || item.purseId } : item)],
    budgets: categories.filter((name) => budgetMap.has(name)).map((name) => budgetMap.get(name)),
    targets: [...current.targets, ...incoming.targets.filter((item) => !targetIds.has(item.id))],
    incomeSources: [...(incoming.incomeSources||[]), ...(current.incomeSources||[]).filter((item) => !new Set((incoming.incomeSources||[]).map((source)=>source.id)).has(item.id))],
    dues: [...(current.dues||[]), ...(incoming.dues||[]).filter((item) => !new Set((current.dues||[]).map((due)=>due.id)).has(item.id))],
    monthlySavingsTargets: { ...(current.monthlySavingsTargets||{}), ...(incoming.monthlySavingsTargets||{}) },
    purses: [...currentPurses, ...addedPurses],
    preferences: incoming.preferences,
  };
}
