import { useState } from 'react';
import { api, errorMessage } from '../api/client';
import { ErrorNote } from './ui';

const EMPTY = { name: '', phone: '', address: '' };

/**
 * "Add customer" button that opens a small form in place, so nothing typed into the page
 * around it is lost. It sits inside the create-chit form, so it is not a <form> itself.
 */
export default function AddCustomer({ onAdded }) {
  const [open, setOpen] = useState(false);
  const [fields, setFields] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  function close() {
    setOpen(false);
    setFields(EMPTY);
    setError(null);
  }

  async function save() {
    if (!fields.name.trim()) {
      setError('Enter the customer name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await api.post('/customers', fields);
      close();
      onAdded(res.data);
    } catch (e) {
      setError(errorMessage(e));
    }
    setSaving(false);
  }

  if (!open) {
    return (
      <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>
        Add customer
      </button>
    );
  }

  const field = (key, title, props) => (
    <label className="label">
      {title}
      <input
        className="input"
        value={fields[key]}
        onChange={(e) => setFields((f) => ({ ...f, [key]: e.target.value }))}
        // Enter saves the customer; it must not create the chit group.
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          if (!saving) save();
        }}
        {...props}
      />
    </label>
  );

  return (
    <div className="space-y-3 rounded-md border border-indigo-200 bg-indigo-50/40 p-3">
      <div className="grid gap-3 sm:grid-cols-3">
        {field('name', 'Name', { maxLength: 100, autoFocus: true })}
        {field('phone', 'Phone', { type: 'tel', maxLength: 20 })}
        {field('address', 'Address', { maxLength: 300 })}
      </div>
      <ErrorNote message={error} />
      <div className="flex gap-2">
        <button type="button" className="btn" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save customer'}
        </button>
        <button type="button" className="btn-secondary" onClick={close} disabled={saving}>
          Cancel
        </button>
      </div>
    </div>
  );
}
