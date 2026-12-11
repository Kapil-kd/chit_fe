import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import { useApi } from '../api/useApi';
import { Badge, ErrorNote, Loading, Stat } from '../components/ui';
import { day, rupee } from '../utils/format';

export default function Dashboard() {
  const { data, error, reload } = useApi('/chits');
  // The group waiting for its delete to be confirmed.
  const [deleting, setDeleting] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    setDeleteError(null);
    try {
      await api.delete(`/chits/${deleting._id}`);
      setDeleting(null);
      reload();
    } catch (e) {
      setDeleteError(errorMessage(e));
    }
    setBusy(false);
  }

  if (!data) return <Loading error={error} />;
  const { chits, totals } = data;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Active groups" value={totals.activeCount} hint={`${chits.length} in total`} />
        <Stat label="Total collection" value={rupee(totals.totalCollection)} />
        <Stat label="Pending dues" value={rupee(totals.pendingDues)} hint="Billed installments not yet paid" />
      </div>

      {deleting && (
        <div role="alertdialog" aria-label="Confirm delete" className="card space-y-3 border-red-300">
          <p className="text-sm">
            Delete <strong>{deleting.name}</strong>
            {deleting.groupCode && ` (${deleting.groupCode})`}? Its members, auctions and payments
            {deleting.totalCollection > 0 && ` (${rupee(deleting.totalCollection)} collected)`} are deleted too. Your
            customer list is kept. This cannot be undone.
          </p>
          <ErrorNote message={deleteError} />
          <div className="flex gap-2">
            <button type="button" className="btn-danger" onClick={remove} disabled={busy}>
              {busy ? 'Deleting…' : 'Delete chit'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setDeleting(null)} disabled={busy}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {chits.length === 0 ? (
        <div className="card text-center">
          <p className="text-slate-600">No chit groups yet.</p>
          <Link to="/chits/new" className="btn mt-3">
            Create your first chit group
          </Link>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Group</th>
                <th>Method</th>
                <th className="num">Chit value</th>
                <th className="num">Members</th>
                <th className="num">Auctions / payouts</th>
                <th>Start date</th>
                <th className="num">Collected</th>
                <th className="num">Pending</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {chits.map((chit) => (
                <tr key={chit._id}>
                  <td>{chit.groupCode || '-'}</td>
                  <td>
                    <Link to={`/chits/${chit._id}`} className="link">
                      {chit.name}
                    </Link>
                  </td>
                  <td className="capitalize">{chit.method}</td>
                  <td className="num">{rupee(chit.chitValue)}</td>
                  <td className="num">
                    {chit.memberCount} / {chit.seats}
                  </td>
                  <td className="num">
                    {chit.completedAuctions} / {chit.auctionCount}
                  </td>
                  <td>{day(chit.startDate)}</td>
                  <td className="num">{rupee(chit.totalCollection)}</td>
                  <td className="num">{rupee(chit.pendingDues)}</td>
                  <td>
                    <Badge status={chit.status} />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn-secondary py-1 text-red-700"
                      aria-label={`Delete ${chit.name}`}
                      disabled={busy}
                      onClick={() => {
                        setDeleteError(null);
                        setDeleting(chit);
                        // The confirmation appears above the table.
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
