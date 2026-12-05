import React, { useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowUpRight, Check, Pencil, PiggyBank, Plus, Trash2, Wallet, X } from 'lucide-react';
import { getFormDefaultDate, localDateKey } from './targets.js';
import { purseBalance } from './purses.js';

export default function PursesPage({ purses, setPurses, items, setItems, purseModal, setPurseModal, fmt, prefs, defaultDate }) {
  const [fundingPurse, setFundingPurse] = useState(null);
  const movements = useMemo(() => [...items].filter(item => item.purseId).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt), [items]);
  function savePurse(purse) {
    if (purseModal?.mode === 'edit') setPurses(current => current.map(item => item.id === purseModal.purse.id ? { ...item, ...purse, id: item.id } : item));
    else setPurses(current => [...current, { ...purse, id: crypto.randomUUID(), createdAt: Date.now() }]);
    setPurseModal(null);
  }
  function addFunds({ amount, date, note }) {
    const purse = fundingPurse;
    setItems(current => [{ id: crypto.randomUUID(), type: 'expense', title: `Contribution to ${purse.name}`, amount, date, note, purseId: purse.id, purseContribution: true, createdAt: Date.now() }, ...current]);
    setFundingPurse(null);
  }
  function removePurse(purse) {
    if (items.some(item => item.purseId === purse.id)) return;
    setPurses(current => current.filter(item => item.id !== purse.id));
  }

  return <section className="inner">
    <div className="page-title">
      <div><div className="eyebrow"><i/> PLAN FOR WHAT’S AHEAD</div><h1>Your purses</h1><p>Set money aside now for the expenses you expect later.</p></div>
      <button className="primary" data-tour-anchor="purses-add" onClick={() => setPurseModal({ mode: 'create' })}><Plus size={18}/>New purse</button>
    </div>
    <div className="purse-guidance panel"><span className="purse-guidance-icon"><PiggyBank size={17}/></span><p>Adding money counts as an expense now. When you later pay from a purse, the purchase lowers its balance without adding to that month’s expenses again.</p></div>
    {purses.length ? <div className="purse-grid">{purses.map(purse => {
      const balance = purseBalance(items, purse.id), progress = purse.targetAmount > 0 ? Math.min(100, balance / purse.targetAmount * 100) : 0;
      const history = movements.filter(item => item.purseId === purse.id).slice(0, 3), linked = movements.some(item => item.purseId === purse.id);
      return <article className="panel purse-card" key={purse.id}>
        <div className="purse-card-head"><span className="purse-card-icon"><Wallet size={18}/></span><div className="purse-card-name"><h2>{purse.name}</h2><small>{linked ? `${movements.filter(item => item.purseId === purse.id).length} purse ${movements.filter(item => item.purseId === purse.id).length === 1 ? 'entry' : 'entries'}` : 'Ready for your first contribution'}</small></div><button className="icon-quiet" aria-label={`Edit ${purse.name}`} onClick={() => setPurseModal({ mode: 'edit', purse })}><Pencil size={15}/></button></div>
        <div className="purse-balance-line"><strong>{fmt(balance)}</strong><span>of {fmt(purse.targetAmount)}</span></div>
        <div className="progress large purse-progress"><i style={{ width: `${progress}%` }}/></div>
        <div className="purse-target-line"><span>{fmt(Math.max(0, purse.targetAmount - balance))} to target</span><b>{Math.round(progress)}%</b></div>
        <div className="purse-card-actions"><button className="primary" onClick={() => setFundingPurse(purse)}><Plus size={15}/>Add funds</button>{!linked&&<button className="text-link" onClick={() => removePurse(purse)}><Trash2 size={14}/>Delete</button>}</div>
        {history.length > 0 && <div className="purse-history"><b>Recent activity</b>{history.map(item => <div className="purse-history-row" key={item.id}><span>{item.purseContribution ? <ArrowDownToLine size={14}/> : <ArrowUpRight size={14}/>}<span>{item.title}<small>{item.date}</small></span></span><strong className={item.purseContribution ? 'income-color' : ''}>{item.purseContribution ? '+' : '−'}{fmt(item.amount)}</strong></div>)}</div>}
      </article>;
    })}</div> : <article className="panel purse-empty"><span><Wallet size={22}/></span><b>No purses yet</b><p>Create a purse for a future cost like travel, annual insurance, or school fees. Add money over time, then choose it when recording a related expense.</p><button className="primary" onClick={() => setPurseModal({ mode: 'create' })}><Plus size={17}/>Create a purse</button></article>}
    {purseModal && <PurseEditor mode={purseModal.mode} initial={purseModal.purse} purses={purses} prefs={prefs} onClose={() => setPurseModal(null)} onSave={savePurse}/>}
    {fundingPurse && <FundPurseEditor purse={fundingPurse} prefs={prefs} fmt={fmt} defaultDate={defaultDate} onClose={() => setFundingPurse(null)} onSave={addFunds}/>}
  </section>;
}

function PurseEditor({ mode, initial, purses, prefs, onClose, onSave }) {
  const [name, setName] = useState(initial?.name || ''), [target, setTarget] = useState(initial?.targetAmount ?? ''), [error, setError] = useState('');
  function submit(event) {
    event.preventDefault(); const clean = name.trim(), amount = Number(target);
    if (!clean) return setError('Enter a name for this purse.');
    if (clean.length > 50) return setError('Keep the purse name under 50 characters.');
    if (purses.some(item => item.name.toLocaleLowerCase() === clean.toLocaleLowerCase() && item.id !== initial?.id)) return setError('A purse with that name already exists.');
    if (!Number.isFinite(amount) || amount <= 0) return setError('Enter a target amount above zero.');
    onSave({ name: clean, targetAmount: amount });
  }
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}><section className="modal purse-editor" role="dialog" aria-modal="true" aria-labelledby="purse-editor-title"><div className="modal-head"><div><span className="kicker">PLAN A FUTURE EXPENSE</span><h2 id="purse-editor-title">{mode === 'edit' ? 'Edit purse' : 'Create a purse'}</h2></div><button className="icon-quiet" onClick={onClose} aria-label="Close purse form"><X size={19}/></button></div><form onSubmit={submit}><label className="field">Purse name<input autoFocus maxLength={50} value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Annual insurance"/></label><label className="field">Savings target<div className="amount-input"><span>{new Intl.NumberFormat(prefs.locale, { style: 'currency', currency: prefs.currency, maximumFractionDigits: 0 }).formatToParts(0).find(part => part.type === 'currency')?.value}</span><input type="number" min="0.01" step="0.01" value={target} onChange={event => setTarget(event.target.value)} placeholder="0.00"/></div></label>{error&&<p className="error">{error}</p>}<div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button className="primary"><Check size={15}/>{mode === 'edit' ? 'Save purse' : 'Create purse'}</button></div></form></section></div>;
}

function FundPurseEditor({ purse, prefs, fmt, defaultDate, onClose, onSave }) {
  const [amount, setAmount] = useState(''), [date, setDate] = useState(defaultDate || getFormDefaultDate() || localDateKey()), [note, setNote] = useState(''), [error, setError] = useState('');
  function submit(event) { event.preventDefault(); const value = Number(amount); if (!Number.isFinite(value) || value <= 0) return setError('Enter an amount above zero.'); onSave({ amount: value, date, note: note.trim() || `Added to ${purse.name}` }); }
  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}><section className="modal purse-editor" role="dialog" aria-modal="true" aria-labelledby="fund-purse-title"><div className="modal-head"><div><span className="kicker">ADD TO {purse.name.toLocaleUpperCase()}</span><h2 id="fund-purse-title">Add funds</h2></div><button className="icon-quiet" onClick={onClose} aria-label="Close add funds form"><X size={19}/></button></div><form onSubmit={submit}><label className="field">Amount<div className="amount-input"><span>{new Intl.NumberFormat(prefs.locale, { style: 'currency', currency: prefs.currency, maximumFractionDigits: 0 }).formatToParts(0).find(part => part.type === 'currency')?.value}</span><input autoFocus type="number" min="0.01" step="0.01" value={amount} onChange={event => setAmount(event.target.value)} placeholder="0.00"/></div><small className="expected-hint">This amount counts as an expense on the date you add it.</small></label><label className="field">Date<input type="date" value={date} onChange={event => setDate(event.target.value)}/></label><label className="field">Note <span className="optional">optional</span><input maxLength={120} value={note} onChange={event => setNote(event.target.value)} placeholder="e.g. Monthly travel savings"/></label>{error&&<p className="error">{error}</p>}<div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button className="primary"><Check size={15}/>Add funds</button></div></form></section></div>;
}
