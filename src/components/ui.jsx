export function ErrorNote({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
      {message}
    </p>
  );
}

export function Warning({ children }) {
  return <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{children}</p>;
}

export function Loading({ error }) {
  return error ? <ErrorNote message={error} /> : <p className="text-sm text-slate-500">Loading…</p>;
}

export function Stat({ label, value, hint }) {
  return (
    <div className="card min-w-0">
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1 text-lg font-semibold break-words tabular-nums sm:text-2xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

const TONES = {
  paid: 'bg-green-100 text-green-800',
  completed: 'bg-green-100 text-green-800',
  active: 'bg-indigo-100 text-indigo-800',
  partial: 'bg-amber-100 text-amber-800',
  pending: 'bg-red-100 text-red-700',
  upcoming: 'bg-slate-100 text-slate-600',
};

export function Badge({ status }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${TONES[status] ?? TONES.upcoming}`}>
      {status}
    </span>
  );
}

export function KasarHelp() {
  return (
    <p className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">
      <strong>Kasar</strong> is the discount the auction winner gives up to take the chit early. It is shared equally by
      all members, which reduces each member's installment.
    </p>
  );
}
