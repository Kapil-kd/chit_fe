import { useEffect, useState } from 'react';
import { api, errorMessage } from '../api/client';
import { money, parseRupees } from '../utils/format';
import { ErrorNote } from './ui';

// `from` is the box last typed in; the server works out the other one.
export const emptyStart = { amount: '', percent: '', from: 'amount' };

/** What one typed row means to the API. Unreadable text becomes -1 so the server reports it. */
export function startEntry(row) {
  const text = row[row.from].trim();
  if (text === '') return {};
  if (row.from === 'amount') return { discountStart: parseRupees(text) ?? -1 };
  const percent = Number(text);
  return { percent: Number.isFinite(percent) ? percent : -1 };
}

/**
 * Month-wise auction start amounts for a discount chit.
 * @param terms the chit terms, or null while incomplete
 * @param rows  one { amount, percent, from } per month
 */
export default function StartAmountTable({ terms, rows, onChange }) {
  const [reply, setReply] = useState({ key: null, rows: [], error: null });
  const request = JSON.stringify(terms && { ...terms, rows: rows.map(startEntry) });

  useEffect(() => {
    if (request === 'null') return undefined;
    let current = true;
    const timer = setTimeout(() => {
      api
        .post('/chits/fill-starts', JSON.parse(request))
        .then((res) => current && setReply({ key: request, rows: res.data, error: null }))
        .catch((e) => current && setReply({ key: request, rows: [], error: errorMessage(e) }));
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [request]);

  if (!terms) return null;
  const fresh = reply.key === request;
  const error = fresh ? reply.error ?? reply.rows.find((r) => r.error)?.error : null;
  const setCell = (index, key, value) => onChange(rows.map((row, i) => (i === index ? { ...row, [key]: value, from: key } : row)));

  /** The typed text, or the server's figure for the other box. A blank row stays blank. */
  function boxValue(row, index, key) {
    if (row.from === key) return row[key];
    const month = reply.rows[index];
    if (row[row.from].trim() === '' || !month) return '';
    return String(month[key === 'amount' ? 'discountStart' : 'percent'] ?? '');
  }

  const placeholder = (index, key) => String(reply.rows[index]?.[key] ?? '');

  return (
    <div className="space-y-2">
      <h2 className="font-semibold">Auction start for each month</h2>
      <p className="text-sm text-slate-600">
        Type the start amount or the percentage per balance month; the other is filled in. Blank months show the
        suggestion in grey, and you can still change any start at its auction.
      </p>
      <ErrorNote message={error} />
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Month</th>
              <th className="num">Balance months</th>
              <th>Start amount (₹)</th>
              <th>% per balance month</th>
              <th className="num">Drop from previous</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const month = i + 1;
              const closed = month === 1 && !terms.monthOneAuction;
              const last = month === terms.members;
              return (
                <tr key={month}>
                  <td>{month}</td>
                  <td className="num">{terms.members - month}</td>
                  {closed || last ? (
                    <td colSpan={3} className="text-slate-500">
                      {closed ? 'Company month, no auction' : 'Last month: only the commission comes off'}
                    </td>
                  ) : (
                    <>
                      <td>
                        <input className="input mt-0 w-36" inputMode="numeric" aria-label={`Month ${month} start amount`} placeholder={placeholder(i, 'discountStart')} value={boxValue(row, i, 'amount')} onChange={(e) => setCell(i, 'amount', e.target.value)} />
                      </td>
                      <td>
                        <input className="input mt-0 w-28" inputMode="decimal" aria-label={`Month ${month} percentage`} placeholder={placeholder(i, 'percent')} value={boxValue(row, i, 'percent')} onChange={(e) => setCell(i, 'percent', e.target.value)} />
                      </td>
                      <td className="num">{money(reply.rows[i]?.drop)}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
