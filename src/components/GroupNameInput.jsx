import { useState } from 'react';
import { useApi } from '../api/useApi';

/**
 * The group name box. Clicking it lists the groups already created with the selected method,
 * with their codes, narrowing as you type. Picking one copies its name and calls `onPick`; the new group still needs its own code.
 */
const methodNames = { auction: 'Auction', discount: 'Discount auction', fixed: 'Fixed' };

export default function GroupNameInput({ value, onChange, onPick, method }) {
  const { data } = useApi('/chits');
  const [open, setOpen] = useState(false);
  // Typing narrows the list; a picked or earlier value should not hide the others.
  const [search, setSearch] = useState('');

  const groups = (data?.chits ?? []).filter((g) => g.method === method);
  const wanted = search.trim().toLowerCase();
  const matches = groups.filter((g) => `${g.name} ${g.groupCode ?? ''}`.toLowerCase().includes(wanted));

  function show() {
    setSearch('');
    setOpen(true);
  }

  return (
    <div className="relative">
      <label className="label">
        Group name
        <input
          className="input"
          value={value}
          placeholder="Diwali Chit"
          required
          maxLength={100}
          autoComplete="off"
          onFocus={show}
          onClick={() => !open && show()}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          onChange={(e) => {
            onChange(e.target.value);
            setSearch(e.target.value);
            setOpen(true);
          }}
        />
      </label>
      {open && matches.length > 0 && (
        <div className="absolute inset-x-0 z-10 mt-1 max-h-64 overflow-y-auto rounded-md border border-slate-200 bg-white text-sm shadow-lg">
          <p className="border-b border-slate-100 px-3 py-1.5 text-xs text-slate-500">Already created: {methodNames[method]}</p>
          <ul>
            {matches.map((g) => (
              <li key={g._id}>
                <button
                  type="button"
                  tabIndex={-1}
                  className="flex w-full cursor-pointer justify-between gap-3 px-3 py-2 text-left hover:bg-indigo-50"
                  // Keeps the box focused, so the list is still there when the click lands.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(g.name);
                    onPick(g);
                    setOpen(false);
                  }}
                >
                  <span>{g.name}</span>
                  <span className="shrink-0 text-slate-500">{g.groupCode || 'No code'}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
