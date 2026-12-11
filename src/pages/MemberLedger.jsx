import { Link, useParams } from 'react-router-dom';
import { useApi } from '../api/useApi';
import ReceiptHistory from '../components/ReceiptHistory';
import { Badge, Loading, Stat } from '../components/ui';
import { day, money, rupee } from '../utils/format';

export default function MemberLedger() {
  const { id, mid } = useParams();
  const { data, error, reload } = useApi(`/chits/${id}/members/${mid}/ledger`);
  if (!data) return <Loading error={error} />;
  const { group, member, rows, totals } = data;
  const receipts = rows.flatMap((row) =>
    row.entries.map((entry) => ({
      ...entry,
      month: row.installmentNo,
      paymentId: row.paymentId,
      max: row.due - row.paid + entry.amount,
    })),
  );

  return (
    <div className="space-y-4">
      <Link to={`/chits/${id}/members`} className="link text-sm">
        ← {group.name}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">{member.name}</h1>
        <p className="text-sm text-slate-600">{[member.phone, member.address].filter(Boolean).join(' · ') || 'Member ledger'}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Billed so far" value={rupee(totals.billed)} />
        <Stat label="Paid" value={rupee(totals.paid)} />
        <Stat label="Balance" value={rupee(totals.balance)} />
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Month</th>
              <th>Date</th>
              <th className="num">Due</th>
              <th className="num">Paid</th>
              <th className="num">Balance</th>
              <th className="num">Total outstanding</th>
              <th>Last payment</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const unbilled = row.status === 'upcoming';
              return (
              <tr key={row.installmentNo} className={unbilled ? 'bg-slate-50 text-slate-400' : ''}>
                <td>
                  {row.installmentNo}
                  {row.won && <span className="ml-2 text-xs font-semibold text-indigo-700">Won</span>}
                </td>
                <td>{day(row.date)}</td>
                <td className="num">
                  {money(row.due)}
                  {row.isEstimate && <span className="block text-xs italic">estimate</span>}
                </td>
                <td className="num">{money(row.paid)}</td>
                <td className="num">{unbilled ? '-' : money(row.balance)}</td>
                <td className="num">{unbilled ? '-' : money(row.runningBalance)}</td>
                <td>{row.paidDate ? `${day(row.paidDate)} · ${row.mode}` : '-'}</td>
                <td>
                  <Badge status={row.status} />
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h2 className="pt-2 text-lg font-semibold">Payment history</h2>
      <div className="table-wrap p-2">
        <ReceiptHistory chitId={id} receipts={receipts} onChanged={reload} showMonth />
      </div>
    </div>
  );
}
