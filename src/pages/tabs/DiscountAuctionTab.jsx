import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { api, errorMessage } from '../../api/client';
import { useApi } from '../../api/useApi';
import { ErrorNote, Loading, Stat, Warning } from '../../components/ui';
import { parseRupees, percent, rupee, todayInput } from '../../utils/format';

export default function DiscountAuctionTab() {
  const { group, reloadGroup } = useOutletContext();
  const first = group.firstAuctionNo;
  const [selected, setSelected] = useState(group.nextAuctionNo ?? first);
  const [saved, setSaved] = useState(null);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        {first === 1 ? 'Every installment has an auction.' : 'Installment 1 is the company’s.'} Auctions are recorded in order.
        {group.nextAuctionNo ? ` Next to record: installment ${group.nextAuctionNo}.` : ' All auctions are recorded.'}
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
          {Array.from({ length: group.auctionCount }, (_, i) => i + first).map((n) => (
            <option key={n} value={n}>
              Installment {n}
            </option>
          ))}
        </select>
      </label>
      <BidForm
        key={selected}
        group={group}
        month={selected}
        onSaved={(message) => {
          setSaved(message);
          if (selected < group.members) setSelected(selected + 1);
          reloadGroup();
        }}
      />
    </div>
  );
}

function BidForm({ group, month, onSaved }) {
  const base = `/chits/${group._id}/auctions/${month}`;
  const { data, error } = useApi(`${base}/preview`);
  // null means "not typed yet": the box then shows the suggested start.
  const [startText, setStartText] = useState(null);
  const [endText, setEndText] = useState('');
  const [winner, setWinner] = useState('');
  const [auctionDate, setAuctionDate] = useState(todayInput());
  const [review, setReview] = useState(null);
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (!data) return <Loading error={error} />;
  const { installment, blockedReason, eligibleMembers } = data;
  const { isLast } = installment;
  // The last month has no bidding: only the commission comes off.
  const start = isLast ? String(installment.discountStart) : startText ?? String(installment.discountStart);
  const end = isLast ? String(installment.discountStart) : endText;

  const change = (setter) => (event) => {
    setter(event.target.value);
    setReview(null);
    setFormError(null);
  };

  async function calculate(event) {
    event.preventDefault();
    const discountStart = parseRupees(start);
    const discount = parseRupees(end);
    if (discountStart === null || discount === null) return setFormError('Enter both auction amounts in whole rupees.');
    if (!winner) return setFormError('Select the winner.');
    setBusy(true);
    setFormError(null);
    try {
      const res = await api.get(`${base}/preview`, { params: { discountStart, discount } });
      setReview(res.data.result);
    } catch (e) {
      setFormError(errorMessage(e));
    } finally {
      setBusy(false);
    }
    return undefined;
  }

  async function save() {
    setBusy(true);
    setFormError(null);
    try {
      await api.post(base, { discountStart: review.discountStart, discount: review.discount, winnerMemberId: winner, auctionDate });
      onSaved(`Installment ${month} auction saved. Winner gets ${rupee(review.payout)}; each member pays ${rupee(review.perMemberAmount)}.`);
    } catch (e) {
      setFormError(errorMessage(e));
      setBusy(false);
    }
  }

  const winnerName = eligibleMembers.find((m) => m._id === winner)?.name;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Suggested start" value={rupee(installment.discountStart)} hint={installment.startPercent === null ? undefined : `${installment.startPercent}% for each balance month`} />
        <Stat label="Commission" value={rupee(group.commission)} />
        <Stat label="Balance months" value={installment.balanceMonths} />
      </div>

      {blockedReason ? (
        <Warning>{blockedReason}.</Warning>
      ) : eligibleMembers.length === 0 ? (
        <Warning>
          No eligible members. <Link className="link" to={`/chits/${group._id}/members`}>Add members</Link> first.
        </Warning>
      ) : (
        <form onSubmit={calculate} className="card grid gap-3 sm:grid-cols-2" noValidate>
          <label className="label">
            Auction start amount (₹)
            <input className="input" inputMode="numeric" value={start} onChange={change(setStartText)} readOnly={isLast} />
            <span className="text-xs font-normal text-slate-500">
              {isLast ? 'Last month: only the commission comes off' : `At least the commission, ${rupee(group.commission)}`}
            </span>
          </label>
          <label className="label">
            Auction end amount (₹)
            <input className="input" inputMode="numeric" value={end} onChange={change(setEndText)} readOnly={isLast} />
            <span className="text-xs font-normal text-slate-500">The highest bid, taken off the chit value</span>
          </label>
          <label className="label">
            Winner
            <select className="input" value={winner} onChange={change(setWinner)}>
              <option value="">Select a member</option>
              {eligibleMembers.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="label">
            Auction date
            <input className="input" type="date" value={auctionDate} onChange={change(setAuctionDate)} />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className="btn" disabled={busy}>
              Calculate
            </button>
          </div>
        </form>
      )}

      <ErrorNote message={formError} />

      {review && (
        <div className="card space-y-3 border-indigo-300">
          <h2 className="font-semibold">Confirm installment {month} auction</h2>
          <p className="text-sm text-slate-600">
            {winnerName} wins at <strong>{rupee(review.discount)}</strong>. Nothing is saved until you confirm, and a saved
            auction cannot be edited.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Winner gets" value={rupee(review.payout)} hint={`${rupee(group.chitValue)} less ${rupee(review.discount)}`} />
            <Stat label="Per member pays" value={rupee(review.perMemberAmount)} hint={`(${rupee(review.payout)} + ${rupee(review.commission)}) / ${group.members}`} />
            <Stat label="Kasar per member" value={rupee(review.kasarPerMember)} />
            <Stat label="Interest per month" value={percent(review.interestPerMonth)} />
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn" onClick={save} disabled={busy}>
              {busy ? 'Saving…' : 'Confirm and save'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setReview(null)} disabled={busy}>
              Back
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
