import { useEffect, useState } from 'react';
import { api, errorMessage } from '../api/client';
import { rupee } from '../utils/format';
import { ErrorNote } from './ui';

/**
 * Start and end interest, and the amount received at each rate in between.
 * `terms` is the chit being created, or null while the form is incomplete.
 */
export default function InterestTable({ terms }) {
  const [range, setRange] = useState({ month: '1', from: '0', to: '2', step: '0.10' });
  const [reply, setReply] = useState({ key: null, data: null, error: null });

  const filled = Object.values(range).every((value) => value.trim() !== '');
  const body = JSON.stringify(terms && filled ? { ...terms, ...range, month: Number(range.month) } : null);

  useEffect(() => {
    if (body === 'null') return undefined;
    let current = true;
    const timer = setTimeout(() => {
      api
        .post('/chits/interest-table', JSON.parse(body))
        .then((res) => current && setReply({ key: body, data: res.data, error: null }))
        .catch((e) => current && setReply({ key: body, data: null, error: errorMessage(e) }));
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [body]);

  const { data, error } = reply.key === body ? reply : { data: null, error: null };
  const set = (key) => (event) => setRange((r) => ({ ...r, [key]: event.target.value }));
  // Enter in these boxes must not create the group.
  const stopEnter = (event) => event.key === 'Enter' && event.preventDefault();

  const field = (key, title) => (
    <label className="label">
      {title}
      <input className="input" inputMode="decimal" value={range[key]} onChange={set(key)} onKeyDown={stopEnter} />
    </label>
  );

  return (
    <div className="card space-y-3">
      <h2 className="font-semibold">Interest amounts</h2>
      <div className="grid grid-cols-2 gap-3">
        {field('from', 'Start interest (%)')}
        {field('to', 'End interest (%)')}
        {field('step', 'Gap (%)')}
        {field('month', 'Current month')}
      </div>
      <ErrorNote message={error} />
      {data && (
        <>
          <p className="text-sm text-slate-600">
            Amount received if the chit is taken in month {range.month}, with {data.balanceMonths} months remaining.
          </p>
          <div className="table-wrap max-h-[55vh] overflow-y-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Interest (%)</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <tr key={row.percent}>
                    <td>{row.percent.toFixed(2)}</td>
                    <td>{rupee(row.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
