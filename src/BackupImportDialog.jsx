import React, { useState } from 'react';
import { ArrowDownToLine, FileText, X } from 'lucide-react';

export default function BackupImportDialog({ backup, onClose, onImport }) {
  const [mode, setMode] = useState('replace');
  const data = backup.data;
  const receipts = data.transactions.filter((item) => item.receipt).length;
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="modal backup-modal" role="dialog" aria-modal="true" aria-labelledby="backup-import-title">
      <div className="modal-head"><div><span className="kicker">MOVE YOUR PERSONAL LEDGER DATA</span><h2 id="backup-import-title">Import backup</h2></div><button className="icon-quiet" onClick={onClose} aria-label="Close"><X size={19}/></button></div>
      <p className="backup-file"><FileText size={16}/><strong>{backup.fileName}</strong></p>
      <div className="backup-preview"><div><strong>{data.transactions.length}</strong><span>entries</span></div><div><strong>{data.categories.length}</strong><span>expense categories</span></div><div><strong>{(data.incomeSources||[]).length}</strong><span>income sources</span></div><div><strong>{data.budgets.length}</strong><span>budgets</span></div><div><strong>{(data.targets||[]).length}</strong><span>targets</span></div><div><strong>{receipts}</strong><span>receipts</span></div><div><strong>{(data.dues||[]).length}</strong><span>lending records</span></div><div><strong>{Object.keys(data.monthlySavingsTargets||{}).length}</strong><span>savings targets</span></div><div><strong>{(data.purses||[]).length}</strong><span>purses</span></div></div>
      <div className="import-options">
        <label className={`import-option ${mode === 'replace' ? 'selected' : ''}`}><input type="radio" name="import-mode" checked={mode === 'replace'} onChange={() => setMode('replace')}/><span><b>Replace this device’s data</b><small>Restore the backup as it was exported. Current local data will be replaced.</small></span></label>
        <label className={`import-option ${mode === 'merge' ? 'selected' : ''}`}><input type="radio" name="import-mode" checked={mode === 'merge'} onChange={() => setMode('merge')}/><span><b>Merge with current data</b><small>Keep current entries, skip duplicate IDs, and add backup categories, budgets, lending records, and purses. Backup savings targets replace matching months.</small></span></label>
      </div>
      <div className="modal-actions"><button className="secondary" onClick={onClose}>Cancel</button><button className="primary" onClick={() => onImport(mode)}><ArrowDownToLine size={16}/>Import data</button></div>
    </section>
  </div>;
}
