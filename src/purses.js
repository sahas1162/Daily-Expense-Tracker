export function purseBalance(items, purseId) {
  return items.reduce((balance, item) => {
    if (item.purseId !== purseId) return balance;
    if (item.purseContribution === true) return balance + item.amount;
    if (item.type === 'expense') return balance - item.amount;
    return balance;
  }, 0);
}

export function isMonthlyExpense(item) {
  return item.type === 'expense' && (!item.purseId || item.purseContribution === true);
}
