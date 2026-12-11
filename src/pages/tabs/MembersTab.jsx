import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { api, errorMessage } from '../../api/client';
import { useApi } from '../../api/useApi';
import CustomerPicker from '../../components/CustomerPicker';
import { ErrorNote, Loading } from '../../components/ui';
import { day, rupee } from '../../utils/format';

export default function MembersTab() {
  const { group, reloadGroup } = useOutletContext();
  const { data: members, error, reload } = useApi(`/chits/${group._id}/members`);
  const { data: customers, error: customersError } = useApi('/customers');
  const [selected, setSelected] = useState([]);
  const [saveError, setSaveError] = useState(null);
  const [saving, setSaving] = useState(false);

  if (!members) return <Loading error={error} />;
  const free = group.seats - members.length;
  const joined = new Set(members.map((m) => m.customerId));

  async function add() {
    setSaving(true);
    setSaveError(null);
    try {
      await api.post(`/chits/${group._id}/members`, { customerIds: selected });
      setSelected([]);
      reload();
      reloadGroup();
    } catch (e) {
      setSaveError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {free <= 0 ? (
        <p className="text-sm text-slate-600">All {group.seats} members have been added.</p>
      ) : (
        <div className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">
              Add from customer list ({free} {free === 1 ? 'place' : 'places'} free)
            </h2>
            <Link to="/customers" className="link text-sm">
              New customer
            </Link>
          </div>
          {customers ? (
            <CustomerPicker customers={customers.filter((c) => !joined.has(c._id))} selected={selected} onChange={setSelected} max={free} />
          ) : (
            <Loading error={customersError} />
          )}
          <button type="button" className="btn" onClick={add} disabled={saving || selected.length === 0}>
            Add {selected.length || ''} to group
          </button>
        </div>
      )}
      <ErrorNote message={saveError} />

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>#</th>
              <th>Name</th>
              <th>Phone</th>
              <th>Address</th>
              <th>Won chit</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {members.length === 0 && (
              <tr>
                <td colSpan={6} className="text-slate-500">No members yet.</td>
              </tr>
            )}
            {members.map((member, index) => (
              <tr key={member._id}>
                <td>{index + 1}</td>
                <td className="font-medium">{member.name}</td>
                <td>{member.phone || '-'}</td>
                <td className="max-w-xs truncate">{member.address || '-'}</td>
                <td>
                  {member.won
                    ? `Month ${member.won.installmentNo} (${day(member.won.date)}) · ${rupee(member.won.amount)}`
                    : 'Not yet'}
                </td>
                <td>
                  <Link className="link" to={`/chits/${group._id}/members/${member._id}`}>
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
