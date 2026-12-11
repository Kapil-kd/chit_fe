import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api, errorMessage } from '../../api/client';
import { useApi } from '../../api/useApi';
import { ErrorNote, Loading, Stat, Warning } from '../../components/ui';
import { rupee, todayInput } from '../../utils/format';

/** Fixed chits: choose who takes each month's published payout. */
export default function PayoutTab() {
  const { group, reloadGroup } = useOutletContext();
  const [selected, setSelected] = useState(group.nextAuctionNo ?? 2);
  const [saved, setSaved] = useState(null);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        {group.firstAuctionNo === 1
          ? 'Choose who takes the payout in each installment; every member can take it once.'
          : 'Installment 1 is the company’s. Choose who takes the payout in each other installment; every member can take it once.'}
      </p>
      {saved && (
        <p role="status" className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
          {saved}
        </p>
      )}
      <label className="label max-w-xs">
        Installment
        <select
          className="input"
          value={selected}
          onChange={(e) => {
            setSelected(Number(e.target.value));
            setSaved(null);
          }}
        >
          {Array.from({ length: group.auctionCount }, (_, i) => i + group.firstAuctionNo).map((n) => (
            <option key={n} value={n}>
              Installment {n}
            </option>
          ))}
        </select>
      </label>
      <PayoutForm
        key={`${selected}-${group.completedAuctions}`}
        group={group}
        month={selected}
        onSaved={(message) => {
          setSaved(message);
          reloadGroup();
        }}
      />
    </div>
  );
}

function PayoutForm({ group, month, onSaved }) {
  const base = `/chits/${group._id}/auctions/${month}`;
  const { data, error } = useApi(`${base}/preview`);
  const [winner, setWinner] = useState('');
  const [date, setDate] = useState(todayInput());
  const [confirming, setConfirming] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (!data) return <Loading error={error} />;
  const { installment, blockedReason, eligibleMembers } = data;
  const name = eligibleMembers.find((m) => m._id === winner)?.name;

  async function save() {
    setBusy(true);
    setSaveError(null);
    try {
      await api.post(base, { winnerMemberId: winner, auctionDate: date });
      onSaved(`${name} takes the installment ${month} payout of ${rupee(installment.payout)}.`);
    } catch (e) {
      setSaveError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Payout" value={rupee(installment.payout)} />
        <Stat label="Installment per member" value={rupee(installment.perMemberAmount)} />
        <Stat label="Kasar per member" value={rupee(installment.kasarPerMember)} />
      </div>
      {blockedReason ? (
        <Warning>{blockedReason}.</Warning>
      ) : (
        <div className="card grid items-end gap-3 sm:grid-cols-3">
          <label className="label">
            Taken by
            <select
              className="input"
              value={winner}
              onChange={(e) => {
                setWinner(e.target.value);
                setConfirming(false);
              }}
            >
              <option value="">Select a member</option>
              {eligibleMembers.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="label">
            Date
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          {confirming ? (
            <button type="button" className="btn" onClick={save} disabled={busy}>
              Confirm: {name} (cannot be edited)
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => setConfirming(true)} disabled={!winner}>
              Assign payout
            </button>
          )}
        </div>
      )}
      <ErrorNote message={saveError} />
    </div>
  );
}
