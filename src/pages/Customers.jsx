import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import { useApi } from '../api/useApi';
import { ErrorNote, Loading } from '../components/ui';
import { money } from '../utils/format';

const EMPTY = { name: '', phone: '', address: '' };

export default function Customers() {
  const { data: customers, error, reload } = useApi('/customers');
  const [form, setForm] = useState(EMPTY);
  const [saveError, setSaveError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  if (!customers) return <Loading error={error} />;
  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));
  const term = search.trim().toLowerCase();
  const visible = customers.filter((c) => `${c.name} ${c.phone}`.toLowerCase().includes(term));

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      await api.post('/customers', form);
      setForm(EMPTY);
      reload();
    } catch (e) {
      setSaveError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Customers</h1>
      <form onSubmit={submit} className="card grid items-end gap-3 sm:grid-cols-4">
        <label className="label">
          Name
          <input className="input" value={form.name} onChange={set('name')} required maxLength={100} />
        </label>
        <label className="label">
          Phone
          <input className="input" type="tel" value={form.phone} onChange={set('phone')} maxLength={20} />
        </label>
        <label className="label">
          Address
          <input className="input" value={form.address} onChange={set('address')} maxLength={300} />
        </label>
        <button type="submit" className="btn" disabled={saving}>
          Add customer
        </button>
      </form>
      <ErrorNote message={saveError} />
      <input
        className="input max-w-xs"
        placeholder="Search name or phone"
        aria-label="Search customers"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Address</th>
              <th className="num">Chits</th>
              <th className="num">Paid</th>
              <th className="num">Due</th>
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} className="text-slate-500">{customers.length ? 'No match.' : 'No customers yet.'}</td>
              </tr>
            )}
            {visible.map((c) => (
              <tr key={c._id}>
                <td>
                  <Link className="link" to={`/customers/${c._id}`}>
                    {c.name}
                  </Link>
                </td>
                <td>{c.phone || '-'}</td>
                <td className="max-w-xs truncate">{c.address || '-'}</td>
                <td className="num">{c.chitCount}</td>
                <td className="num">{money(c.paid)}</td>
                <td className={`num ${c.due > 0 ? 'font-semibold text-red-700' : ''}`}>{money(c.due)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
