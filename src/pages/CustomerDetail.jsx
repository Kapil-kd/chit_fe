import { Link, useParams } from 'react-router-dom';
import { useApi } from '../api/useApi';
import { Loading, Stat } from '../components/ui';
import { money, rupee } from '../utils/format';

export default function CustomerDetail() {
  const { cid } = useParams();
  const { data, error } = useApi(`/customers/${cid}`);
  if (!data) return <Loading error={error} />;

  return (
    <div className="space-y-4">
      <Link to="/customers" className="link text-sm">
        ← Customers
      </Link>
      <div>
        <h1 className="text-2xl font-semibold">{data.name}</h1>
        <p className="text-sm text-slate-600">{[data.phone, data.address].filter(Boolean).join(' · ') || 'No contact details'}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Chits" value={data.chitCount} />
        <Stat label="Paid" value={rupee(data.paid)} />
        <Stat label="Due now" value={rupee(data.due)} />
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Chit group</th>
              <th>Method</th>
              <th className="num">Paid</th>
              <th className="num">Due</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {data.chits.length === 0 && (
              <tr>
                <td colSpan={5} className="text-slate-500">Not in any chit group yet.</td>
              </tr>
            )}
            {data.chits.map((seat) => (
              <tr key={seat.memberId}>
                <td>
                  <Link className="link" to={`/chits/${seat.chitGroupId}/payments`}>
                    {seat.chitName}
                  </Link>
                </td>
                <td className="capitalize">{seat.method}</td>
                <td className="num">{money(seat.paid)}</td>
                <td className="num">{money(seat.due)}</td>
                <td>
                  <Link className="link" to={`/chits/${seat.chitGroupId}/members/${seat.memberId}`}>
                    Ledger
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
