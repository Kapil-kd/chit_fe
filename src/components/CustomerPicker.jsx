import { useState } from 'react';
import { Link } from 'react-router-dom';

/** Checklist of customers with search; stops at `max` selections. */
export default function CustomerPicker({ customers, selected, onChange, max }) {
  const [search, setSearch] = useState('');
  const term = search.trim().toLowerCase();
  const visible = customers.filter((c) => `${c.name} ${c.phone}`.toLowerCase().includes(term));

  const toggle = (id) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  if (customers.length === 0) {
    return (
      <p className="text-sm text-slate-600">
        No customers available. <Link to="/customers" className="link">Add customers</Link> first.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <input
          className="input mt-0 max-w-xs"
          placeholder="Search name or phone"
          aria-label="Search customers"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className="text-sm font-medium">
          {selected.length} of {max} selected
        </span>
      </div>
      <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200 bg-white">
        {visible.map((c) => {
          const checked = selected.includes(c._id);
          return (
            <li key={c._id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50">
                <input type="checkbox" checked={checked} disabled={!checked && selected.length >= max} onChange={() => toggle(c._id)} />
                <span className="font-medium">{c.name}</span>
                <span className="text-slate-500">{c.phone}</span>
              </label>
            </li>
          );
        })}
        {visible.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">No match.</li>}
      </ul>
    </div>
  );
}
