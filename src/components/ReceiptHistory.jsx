import { useState } from 'react';
import { api, errorMessage } from '../api/client';
import { day, money, parseRupees, rupee } from '../utils/format';
import { ErrorNote } from './ui';

/**
 * Every part payment, each with Edit and Delete.
 * @param receipts [{ _id, paymentId, amount, mode, paidDate, max, month? }]
 *   max is the largest this receipt may be changed to.
 * @param onChanged called after a change so the page can refresh its figures
 */
export default function ReceiptHistory({ chitId, receipts, onChanged, showMonth = false }) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function send(request) {
    setBusy(true);
    setError(null);
    try {
      await request();
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      onChanged();
      setBusy(false);
    }
  }

  if (receipts.length === 0) return <p className="text-sm text-slate-500">No payments recorded.</p>;
  const url = (r) => `/chits/${chitId}/payments/${r.paymentId}/entries/${r._id}`;

  return (
    <div className="space-y-2">
      <ErrorNote message={error} />
      <table className="table">
        <thead>
          <tr>
            {showMonth && <th>Month</th>}
            <th>Paid on</th>
            <th className="num">Amount</th>
            <th>Mode</th>
            <th>Edit / delete</th>
          </tr>
        </thead>
        <tbody>
          {receipts.map((receipt) => (
            <ReceiptRow
              key={`${receipt._id}-${receipt.amount}-${receipt.mode}-${receipt.paidDate}`}
              receipt={receipt}
              showMonth={showMonth}
              busy={busy}
              onSave={(changes) => send(() => api.put(url(receipt), changes))}
              onDelete={() => send(() => api.delete(url(receipt)))}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReceiptRow({ receipt, showMonth, busy, onSave, onDelete }) {
  const initial = { amount: String(receipt.amount), mode: receipt.mode, paidDate: receipt.paidDate.slice(0, 10) };
  const [view, setView] = useState('idle');
  const [draft, setDraft] = useState(initial);
  const amount = parseRupees(draft.amount);
  const valid = amount > 0 && amount <= receipt.max && draft.paidDate !== '';
  const editing = view === 'edit';
  const set = (key) => (event) => setDraft((d) => ({ ...d, [key]: event.target.value }));

  function cancel() {
    setDraft(initial);
    setView('idle');
  }

  async function save() {
    if (valid && (await onSave({ amount, mode: draft.mode, paidDate: draft.paidDate }))) setView('idle');
  }

  // Enter saves and Escape cancels while editing.
  const onKeyDown = (event) => {
    if (event.key === 'Enter') save();
    if (event.key === 'Escape') cancel();
  };

  return (
    <tr>
      {showMonth && <td>{receipt.month}</td>}
      <td>
        {editing ? (
          <input className="input mt-0 w-40 py-1" type="date" aria-label="Paid on" value={draft.paidDate} onChange={set('paidDate')} onKeyDown={onKeyDown} />
        ) : (
          day(receipt.paidDate)
        )}
      </td>
      <td className="num">
        {editing ? (
          <>
            <input className="input mt-0 w-28 py-1 text-right" inputMode="numeric" aria-label="Amount" value={draft.amount} onChange={set('amount')} onKeyDown={onKeyDown} />
            {!valid && <span className="block text-xs text-red-700">1 to {money(receipt.max)}, with a date</span>}
          </>
        ) : (
          money(receipt.amount)
        )}
      </td>
      <td className={editing ? '' : 'uppercase'}>
        {editing ? (
          <select className="input mt-0 w-24 py-1" aria-label="Payment mode" value={draft.mode} onChange={set('mode')}>
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="bank">Bank</option>
          </select>
        ) : (
          receipt.mode
        )}
      </td>
      <td>
        <div className="flex items-center gap-2">
          {view === 'idle' && (
            <>
              <button type="button" className="btn-secondary py-1" disabled={busy} onClick={() => setView('edit')}>
                Edit
              </button>
              <button type="button" className="btn-secondary py-1 text-red-700" disabled={busy} onClick={() => setView('delete')}>
                Delete
              </button>
            </>
          )}
          {editing && (
            <>
              <button type="button" className="btn py-1" disabled={busy || !valid} onClick={save}>
                Save
              </button>
              <button type="button" className="btn-secondary py-1" onClick={cancel}>
                Cancel
              </button>
            </>
          )}
          {view === 'delete' && (
            <>
              <span className="text-sm">Delete {rupee(receipt.amount)}?</span>
              <button type="button" className="btn-danger py-1" disabled={busy} onClick={onDelete}>
                Yes, delete
              </button>
              <button type="button" className="btn-secondary py-1" onClick={cancel}>
                No
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
}
