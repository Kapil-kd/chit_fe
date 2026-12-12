import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { api, errorMessage } from '../../api/client';
import { useApi } from '../../api/useApi';
import { ErrorNote, KasarHelp, Loading, Stat, Warning } from '../../components/ui';
import { money, parseRupees, percent, rupee, todayInput } from '../../utils/format';

export default function AuctionTab() {
  const { group, reloadGroup } = useOutletContext();
  const first = group.firstAuctionNo;
  const [selected, setSelected] = useState(group.nextAuctionNo ?? first);
  const [saved, setSaved] = useState(null);
  // 'percent' works the start out from a rate; 'bid' takes the amount the customer gives up.
  const [mode, setMode] = useState('percent');
  // Bumped to reload the form after a saved month is changed.
  const [version, setVersion] = useState(0);
  const options = Array.from({ length: group.members - first + 1 }, (_, i) => i + first);

  return (
    <div className="space-y-4">
      <KasarHelp />
      <p className="text-sm text-slate-600">
        {first === 1 ? 'Every installment has an auction.' : 'Installment 1 is the company’s and has no auction.'} Auctions are
        recorded in order.
        {group.nextAuctionNo ? ` Next to record: installment ${group.nextAuctionNo}.` : ' All auctions are recorded.'}
      </p>
      {saved && (
        <p role="status" className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
          {saved}
        </p>
      )}
      <fieldset>
        <legend className="label">Auction by</legend>
        <div className="mt-1 flex flex-wrap gap-4 text-sm">
          {[
            ['percent', 'Percentage', 'The start amount comes from a percentage'],
            ['bid', 'Bid amount', 'The customer bids the amount to give up'],
          ].map(([value, title, hint]) => (
            <label key={value} className="flex cursor-pointer items-center gap-2">
              <input type="radio" name="auctionBy" checked={mode === value} onChange={() => setMode(value)} />
              <span>
                <strong>{title}</strong> <span className="text-slate-500">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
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
          {options.map((n) => (
            <option key={n} value={n}>
              Installment {n}
            </option>
          ))}
        </select>
      </label>
      <AuctionForm
        key={`${selected}-${version}-${mode}`}
        byBid={mode === 'bid'}
        group={group}
        installmentNo={selected}
        onSaved={(message) => {
          setSaved(message);
          if (selected < group.members) setSelected(selected + 1);
          reloadGroup();
        }}
        onChanged={(message) => {
          setSaved(message);
          setVersion((v) => v + 1);
          reloadGroup();
        }}
      />
    </div>
  );
}

const standardStart = { from: 'percent', text: '1' };
const standardBidStart = { from: 'bidPercent', text: '1' };

function AuctionForm({ group, installmentNo, byBid, onSaved, onChanged }) {
  const base = `/chits/${group._id}/auctions/${installmentNo}`;
  const { data, error } = useApi(`${base}/preview`);
  const [bid, setBid] = useState('');
  const [winner, setWinner] = useState('');
  const [auctionDate, setAuctionDate] = useState(todayInput());
  const [review, setReview] = useState(null);
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);
  // The auction start can be set as a percentage per balance month or as an amount.
  // `typed` is { from: 'percent' | 'amount' | 'bidPercent' | 'bid', text }. It starts at the standard 1%.
  // With a bid amount, 'bidPercent' and 'bid' are the two ways of giving the opening bid.
  const [typed, setTyped] = useState(byBid ? standardBidStart : standardStart);
  const [adjusted, setAdjusted] = useState({ key: null, row: null, error: null });
  const typedKey = `${typed.from}:${typed.text}`;
  let startParams = null;
  if (typed?.from === 'percent' && typed.text.trim() !== '') startParams = { percent: typed.text.trim() };
  if (typed?.from === 'amount' && parseRupees(typed.text)) startParams = { auctionStart: parseRupees(typed.text) };
  if (typed.from === 'bidPercent' && typed.text.trim() !== '') startParams = { bidStartPercent: typed.text.trim() };
  // A bid is the amount taken off the chit value; the server wants what the customer would get.
  const startBid = typed.from === 'bid' ? parseRupees(typed.text) : null;
  if (startBid !== null && startBid >= group.commission && startBid < group.chitValue) {
    startParams = { auctionStart: group.chitValue - startBid };
  }
  const startJson = JSON.stringify(startParams);

  // The server works out the other box as one is typed.
  useEffect(() => {
    if (startJson === 'null') return undefined;
    let current = true;
    const timer = setTimeout(() => {
      api
        .get(`${base}/preview`, { params: JSON.parse(startJson) })
        .then((res) => current && setAdjusted({ key: typedKey, row: res.data.installment, error: null }))
        .catch((e) => current && setAdjusted({ key: typedKey, row: null, error: errorMessage(e) }));
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [base, startJson, typedKey]);

  if (!data) return <Loading error={error} />;
  const { blockedReason, eligibleMembers, recorded } = data;
  const reply = adjusted.key === typedKey ? adjusted : null;
  const installment = reply?.row ?? data.installment;
  // What was typed is still being worked out, or cannot be used.
  // The last installment's start is fixed, so a bid auction has nothing to type there.
  const pending = !reply?.row && !(byBid && data.installment.isLast);
  const percentShown = typed.from === 'percent' ? typed.text : pending ? '' : String(installment.percentPerMonth);
  const amountShown = typed?.from === 'amount' ? typed.text : pending ? '' : String(installment.auctionStart);
  const locked = data.installment.isLast || Boolean(blockedReason);
  const openingBid = pending ? null : group.chitValue - installment.auctionStart;
  const bidPercentShown = typed.from === 'bidPercent' ? typed.text : pending ? '' : String(installment.bidStartPercent);
  const openingBidShown = typed.from === 'bid' ? typed.text : pending ? '' : String(openingBid);
  // What is sent with the bid: a bid auction has already turned what was typed into a start.
  const chosenStart = !byBid ? startParams : installment.isLast ? {} : { auctionStart: installment.auctionStart };
  // The last installment has no discount, so its bid is fixed.
  const bidText = installment.isLast ? String(byBid ? group.commission : installment.auctionStart) : bid;
  const lowestBid = installment.isLast ? group.commission : openingBid;
  const bidAmount = parseRupees(bidText);
  const receives = byBid && bidAmount !== null && bidAmount < group.chitValue ? group.chitValue - bidAmount : null;

  const change = (setter) => (event) => {
    setter(event.target.value);
    setReview(null);
    setFormError(null);
  };

  async function calculate(event) {
    event.preventDefault();
    const auctionEnd = byBid ? receives : parseRupees(bidText);
    if (byBid && (receives === null || bidAmount < lowestBid)) {
      return setFormError(`Enter a bid from ${rupee(lowestBid)} to less than ${rupee(group.chitValue)}.`);
    }
    if (!auctionEnd) return setFormError('Enter the final bid in whole rupees, more than 0.');
    if (!winner) return setFormError('Select the member.');
    setBusy(true);
    setFormError(null);
    try {
      const res = await api.get(`${base}/preview`, { params: { auctionEnd, ...chosenStart } });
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
      await api.post(base, { auctionEnd: review.auctionEnd, ...chosenStart, byBid, winnerMemberId: winner, auctionDate });
      onSaved(`Installment ${installmentNo} auction saved. Each member pays ${rupee(review.perMemberAmount)}.`);
    } catch (e) {
      setFormError(errorMessage(e));
      setBusy(false);
    }
  }

  const winnerName = eligibleMembers.find((m) => m._id === winner)?.name;

  return (
    <div className="space-y-4">
      {byBid ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Chit value" value={rupee(group.chitValue)} hint={`Commission ${rupee(group.commission)}`} />
          <div className="card">
            <label className="text-xs font-medium tracking-wide text-slate-500 uppercase" htmlFor="bid-rate">
              Percentage (%)
            </label>
            <input
              id="bid-rate"
              className="input text-lg font-semibold"
              inputMode="decimal"
              value={installment.isLast ? '0' : bidPercentShown}
              onChange={(e) => change(setTyped)({ target: { value: { from: 'bidPercent', text: e.target.value } } })}
              readOnly={locked}
            />
            <p className="mt-1 text-xs text-slate-500">
              {pending && typed.from === 'bidPercent'
                ? 'Enter a percentage from 0 to 10'
                : `${rupee(group.amountAfterCommission)} × % × ${installment.balanceMonths} months`}
            </p>
          </div>
          <div className="card">
            <label className="text-xs font-medium tracking-wide text-slate-500 uppercase" htmlFor="start-bid">
              Auction starts at (₹)
            </label>
            <input
              id="start-bid"
              className="input text-lg font-semibold"
              inputMode="numeric"
              value={installment.isLast ? String(group.commission) : openingBidShown}
              onChange={(e) => change(setTyped)({ target: { value: { from: 'bid', text: e.target.value } } })}
              readOnly={locked}
            />
            <p className="mt-1 text-xs text-slate-500">
              {pending
                ? `Enter an amount from ${rupee(group.commission)}`
                : openingBid === group.commission
                  ? 'The commission is the lowest allowed start'
                  : 'Bids start from this amount'}
            </p>
          </div>
          <Stat label="Customer receives" value={receives === null ? '-' : rupee(receives)} hint="Chit value less the final bid" />
          <Stat label="Balance months" value={installment.balanceMonths} />
        </div>
      ) : (
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Amount without commission" value={rupee(group.amountAfterCommission)} hint={`${rupee(group.chitValue)} less ${rupee(group.commission)}`} />
        <div className="card">
          <label className="text-xs font-medium tracking-wide text-slate-500 uppercase" htmlFor="rate">
            Percentage (%)
          </label>
          <input
            id="rate"
            className="input text-lg font-semibold"
            inputMode="decimal"
            value={percentShown}
            onChange={(e) => change(setTyped)({ target: { value: { from: 'percent', text: e.target.value } } })}
            readOnly={locked}
          />
          <p className="mt-1 text-xs text-slate-500">
            {pending && typed.from === 'percent' ? 'Enter a percentage from 0 to 10' : 'Standard is 1%'}
          </p>
        </div>
        <div className="card">
          <label className="text-xs font-medium tracking-wide text-slate-500 uppercase" htmlFor="start">
            Auction start amount (₹)
          </label>
          <input
            id="start"
            className="input text-lg font-semibold"
            inputMode="numeric"
            value={amountShown}
            onChange={(e) => change(setTyped)({ target: { value: { from: 'amount', text: e.target.value } } })}
            readOnly={locked}
          />
          <p className="mt-1 text-xs text-slate-500">
            {pending
              ? `Enter an amount up to ${rupee(group.amountAfterCommission)}`
              : `${rupee(installment.auctionStart)} is the highest allowed final bid`}
            {typedKey !== `${standardStart.from}:${standardStart.text}` && !blockedReason && (
              <button
                type="button"
                className="link ml-2"
                onClick={() => {
                  setTyped(standardStart);
                  setReview(null);
                }}
              >
                Reset
              </button>
            )}
          </p>
        </div>
        <Stat label="Kasar at start" value={pending ? '-' : rupee(installment.kasarAtStart)} />
        <Stat label="Balance months" value={installment.balanceMonths} />
      </div>
      )}

      {recorded ? (
        recorded.hasPayments ? (
          <Warning>
            Installment {installmentNo} was not bid, at {rupee(recorded.auctionEnd)}. Money has been received for it, so
            delete those payments before changing the amount.
          </Warning>
        ) : (
          <NoBidPanel
            base={base}
            group={group}
            initialAmount={recorded.auctionEnd}
            title={`Installment ${installmentNo}: not bid`}
            note="You can change the amount, or undo this to record an auction instead."
            saveLabel="Save changes"
            onSave={async (auctionEnd, row) => {
              await api.put(base, { auctionEnd });
              onChanged(`Installment ${installmentNo} updated. Each member pays ${rupee(row.perMemberAmount)}.`);
            }}
            secondLabel="Undo not bid"
            onSecond={async () => {
              await api.delete(base);
              onChanged(`Installment ${installmentNo} is open again.`);
            }}
          />
        )
      ) : blockedReason ? (
        <Warning>{blockedReason}.</Warning>
      ) : eligibleMembers.length === 0 ? (
        <Warning>
          No eligible members. <Link className="link" to={`/chits/${group._id}/members`}>Add members</Link> first.
        </Warning>
      ) : (
        <form onSubmit={calculate} className="card grid gap-3 sm:grid-cols-3" noValidate>
          <label className="label">
            {byBid ? 'Customer’s final bid (₹)' : 'Final bid (₹)'}
            <input className="input" inputMode="numeric" value={bidText} onChange={change(setBid)} readOnly={installment.isLast} />
            <span className="text-xs font-normal text-slate-500">
              {installment.isLast
                ? 'Last installment: no kasar, so the bid is fixed'
                : byBid
                  ? receives !== null
                    ? `Customer receives ${rupee(receives)}`
                    : lowestBid
                      ? `At least ${rupee(lowestBid)}`
                      : 'Enter the auction start first'
                  : parseRupees(bid)
                  ? rupee(parseRupees(bid))
                  : `Up to ${money(installment.auctionStart)}`}
            </span>
          </label>
          <label className="label">
            Member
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
          <div className="flex flex-wrap gap-2 sm:col-span-3">
            <button type="submit" className="btn" disabled={busy || pending}>
              Calculate
            </button>
            <button type="button" className="btn-secondary" onClick={() => {
                setFormError(null);
                setReview({ noBid: true });
              }} disabled={busy}>
              No one bid
            </button>
          </div>
        </form>
      )}

      <ErrorNote message={formError} />

      {review?.noBid && (
        <NoBidPanel
          base={base}
          group={group}
          initialAmount={group.amountAfterCommission}
          title={`Confirm installment ${installmentNo} as not bid`}
          note="No one takes the chit. Change the amount if needed; nothing is saved until you confirm."
          saveLabel="Confirm and save"
          onSave={async (auctionEnd, row) => {
            await api.post(base, { noBid: true, auctionEnd, auctionDate });
            onSaved(`Installment ${installmentNo} marked as not bid. Each member pays ${rupee(row.perMemberAmount)}.`);
          }}
          secondLabel="Back"
          onSecond={() => setReview(null)}
        />
      )}

      {review && !review.noBid && (
        <div className="card space-y-3 border-indigo-300">
          <h2 className="font-semibold">Confirm installment {installmentNo} auction</h2>
          <p className="text-sm text-slate-600">
            {byBid ? (
              <>
                {winnerName} bids <strong>{rupee(group.chitValue - review.auctionEnd)}</strong> and receives{' '}
                <strong>{rupee(review.auctionEnd)}</strong>.
              </>
            ) : (
              <>
                {winnerName} takes the chit with a final bid of <strong>{rupee(review.auctionEnd)}</strong>.
              </>
            )}{' '}
            Nothing is saved until you confirm, and a saved auction cannot be edited.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Kasar (final)" value={rupee(review.kasarFinal)} hint={`${rupee(review.kasarPerMember)} off per member`} />
            <Stat label="Per member pays" value={rupee(review.perMemberAmount)} />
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

/** A month nobody bid on: the amount can be edited, and the server shows what each member then pays. */
function NoBidPanel({ base, group, initialAmount, title, note, saveLabel, onSave, secondLabel, onSecond }) {
  const [text, setText] = useState(String(initialAmount));
  const [reply, setReply] = useState({ key: null, row: null, error: null });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const amount = parseRupees(text);

  useEffect(() => {
    if (!amount) return undefined;
    let current = true;
    const timer = setTimeout(() => {
      api
        .get(`${base}/preview`, { params: { noBid: true, auctionEnd: amount } })
        .then((res) => current && setReply({ key: amount, row: res.data.result, error: null }))
        .catch((e) => current && setReply({ key: amount, row: null, error: errorMessage(e) }));
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [base, amount]);

  const row = amount && reply.key === amount ? reply.row : null;

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
    }
    setBusy(false);
  }

  return (
    <div className="card space-y-3 border-indigo-300">
      <h2 className="font-semibold">{title}</h2>
      <p className="text-sm text-slate-600">{note}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card">
          <label className="text-xs font-medium tracking-wide text-slate-500 uppercase" htmlFor="no-bid-amount">
            Amount without commission (₹)
          </label>
          <input id="no-bid-amount" className="input text-lg font-semibold" inputMode="numeric" value={text} onChange={(e) => setText(e.target.value)} />
          <p className="mt-1 text-xs text-slate-500">
            Full amount is {rupee(group.amountAfterCommission)}
            {amount !== group.amountAfterCommission && (
              <button type="button" className="link ml-2" onClick={() => setText(String(group.amountAfterCommission))}>
                Reset
              </button>
            )}
          </p>
        </div>
        <Stat
          label="Per member pays"
          value={row ? rupee(row.perMemberAmount) : '-'}
          hint={row ? `(${rupee(row.auctionEnd)} + ${rupee(group.commission)}) / ${group.members}` : undefined}
        />
        <Stat label="Kasar" value={row ? rupee(row.kasarFinal) : '-'} />
      </div>
      <ErrorNote message={error || (reply.key === amount ? reply.error : null)} />
      <div className="flex gap-2">
        <button type="button" className="btn" disabled={busy || !row} onClick={() => run(() => onSave(amount, row))}>
          {busy ? 'Saving…' : saveLabel}
        </button>
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => run(async () => onSecond())}>
          {secondLabel}
        </button>
      </div>
    </div>
  );
}
