import { Fragment, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { api, errorMessage } from '../../api/client';
import { useApi } from '../../api/useApi';
import ReceiptHistory from '../../components/ReceiptHistory';
import { Badge, ErrorNote, Loading, Stat, Warning } from '../../components/ui';
import { day, money, parseRupees, rupee, todayInput } from '../../utils/format';

export default function PaymentsTab() {
  const { group, reloadGroup } = useOutletContext();
  // Fixed chits open on this month; auction chits on the latest month with an auction.
  const initial = group.method === 'fixed' ? group.currentInstallmentNo : group.nextAuctionNo ? Math.max(1, group.nextAuctionNo - 1) : group.members;
  const [instNo, setInstNo] = useState(initial);
  const [mode, setMode] = useState('cash');
  // null until the user picks a date; until then "Paid on" follows the selected month.
  const [chosenDate, setChosenDate] = useState(null);
  const { data: schedule } = useApi(`/chits/${group._id}/schedule`);
  const monthDate = schedule?.installments[instNo - 1]?.date.slice(0, 10);
  // A month still in the future cannot have been paid on its due date yet.
  const paidDate = chosenDate ?? (monthDate && monthDate < todayInput() ? monthDate : todayInput());
  const { data, error, reload } = useApi(`/chits/${group._id}/payments?instNo=${instNo}`);
  const [saveError, setSaveError] = useState(null);
  const [busy, setBusy] = useState(false);
  // The member whose payment history is showing.
  const [open, setOpen] = useState(null);
  // The installment "Pay all" is waiting to be confirmed for.
  const [payAllFor, setPayAllFor] = useState(null);

  function selectInstallment(n) {
    setInstNo(n);
    setSaveError(null);
    setOpen(null);
    setChosenDate(null);
    setPayAllFor(null);
  }

  function refresh() {
    reload();
    reloadGroup();
  }

  async function record(memberId, amountPaid) {
    setBusy(true);
    setSaveError(null);
    try {
      await api.post(`/chits/${group._id}/payments`, { memberId, installmentNo: instNo, amountPaid, mode, paidDate });
    } catch (e) {
      setSaveError(errorMessage(e));
    } finally {
      refresh();
      setBusy(false);
    }
  }

  // Everyone who still owes something for the selected installment.
  const owing = data?.installment.isFinal ? data.members.filter((m) => m.balance > 0) : [];
  const owingTotal = owing.reduce((total, m) => total + m.balance, 0);

  async function payAll() {
    setBusy(true);
    setSaveError(null);
    let done = 0;
    try {
      // One at a time, so a failure shows exactly how far it got.
      for (const m of owing) {
        await api.post(`/chits/${group._id}/payments`, { memberId: m.memberId, installmentNo: instNo, amountPaid: m.balance, mode, paidDate });
        done += 1;
      }
    } catch (e) {
      setSaveError(`Recorded ${done} of ${owing.length} payments, then stopped: ${errorMessage(e)}`);
    } finally {
      setPayAllFor(null);
      refresh();
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
        <div className="label">
          <label htmlFor="installment">Installment</label>
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              className="btn-secondary mt-1 shrink-0"
              aria-label="Previous installment"
              onClick={() => selectInstallment(instNo - 1)}
              disabled={busy || instNo <= 1}
            >
              Prev
            </button>
            <select id="installment" className="input min-w-0 flex-1" value={instNo} onChange={(e) => selectInstallment(Number(e.target.value))}>
              {Array.from({ length: group.members }, (_, i) => i + 1).map((n) => {
                const date = schedule?.installments[n - 1]?.date;
                return (
                  <option key={n} value={n}>
                    Installment {n}
                    {date ? ` - ${day(date)}` : ''}
                  </option>
                );
              })}
            </select>
            <button
              type="button"
              className="btn-secondary mt-1 shrink-0"
              aria-label="Next installment"
              onClick={() => selectInstallment(instNo + 1)}
              disabled={busy || instNo >= group.members}
            >
              Next
            </button>
          </div>
        </div>
        <label className="label">
          Payment mode
          <select className="input" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="bank">Bank</option>
          </select>
        </label>
        <label className="label">
          Paid on
          <input className="input" type="date" value={paidDate} onChange={(e) => setChosenDate(e.target.value || null)} />
        </label>
      </div>

      <ErrorNote message={saveError} />

      {!data ? (
        <Loading error={error} />
      ) : (
        <>
          {!data.installment.isFinal && (
            <Warning>The amount for installment {instNo} is an estimate. Record its auction before taking payments.</Warning>
          )}
          {data.installment.isFinal && !data.installment.isDue && (
            <Warning>Installment {instNo} falls due on {day(data.installment.date)}. Anything taken now is an advance.</Warning>
          )}
          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
            <Stat
              label={`Amount on ${day(data.installment.date)}`}
              value={rupee(data.installment.perMemberAmount)}
              hint={`${rupee(data.totals.due)} from all members`}
            />
            <Stat label="Paid" value={rupee(data.totals.paid)} />
            <Stat label="Balance this month" value={rupee(data.totals.balance)} />
            <Stat label="Earlier months due" value={rupee(data.totals.previousDue)} />
          </div>
          {owing.length > 0 &&
            (payAllFor === instNo ? (
              <div className="card flex flex-wrap items-center justify-between gap-3 border-indigo-300">
                <p className="text-sm">
                  Record <strong>{rupee(owingTotal)}</strong> from {owing.length} {owing.length === 1 ? 'member' : 'members'} for
                  installment {instNo}, by {{ cash: 'cash', upi: 'UPI', bank: 'bank' }[mode]} on {day(paidDate)}?
                </p>
                <div className="flex gap-2">
                  <button type="button" className="btn" onClick={payAll} disabled={busy}>
                    {busy ? 'Saving…' : 'Confirm pay all'}
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => setPayAllFor(null)} disabled={busy}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex justify-end">
                <button type="button" className="btn" onClick={() => setPayAllFor(instNo)} disabled={busy}>
                  Pay all ({rupee(owingTotal)})
                </button>
              </div>
            ))}
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th className="num">Amount</th>
                  <th className="num">Paid</th>
                  <th className="num">Balance</th>
                  <th className="num">Earlier due</th>
                  <th>Status</th>
                  <th>Last payment</th>
                  <th>Amount received</th>
                  <th>History</th>
                </tr>
              </thead>
              <tbody>
                {data.members.length === 0 && (
                  <tr>
                    <td colSpan={9} className="text-slate-500">No members yet.</td>
                  </tr>
                )}
                {data.members.map((m) => (
                  <Fragment key={m.memberId}>
                  <tr>
                    <td>
                      <Link className="link" to={`/chits/${group._id}/members/${m.memberId}`}>
                        {m.name}
                      </Link>
                    </td>
                    <td className="num">{money(m.amountDue)}</td>
                    <td className="num">{money(m.amountPaid)}</td>
                    <td className="num font-semibold">{money(m.balance)}</td>
                    <td className={`num ${m.previousDue > 0 ? 'text-red-700' : ''}`}>{money(m.previousDue)}</td>
                    <td>
                      <Badge status={m.status} />
                    </td>
                    <td>{m.paidDate ? `${day(m.paidDate)} · ${m.mode}` : '-'}</td>
                    <td>
                      {m.balance > 0 && data.installment.isFinal && (
                        // Keyed on the balance so the field refills after each payment.
                        <PayCell key={`${m.memberId}-${instNo}-${m.balance}`} member={m} busy={busy} onPay={(amount) => record(m.memberId, amount)} />
                      )}
                    </td>
                    <td>
                      {m.entries.length > 0 && (
                        <button
                          type="button"
                          className="btn-secondary py-1"
                          aria-expanded={open === m.memberId}
                          onClick={() => setOpen(open === m.memberId ? null : m.memberId)}
                        >
                          {open === m.memberId ? 'Hide' : 'Show'} ({m.entries.length})
                        </button>
                      )}
                    </td>
                  </tr>
                  {open === m.memberId && (
                    <tr className="bg-slate-50">
                      <td colSpan={9}>
                        <ReceiptHistory
                          chitId={group._id}
                          receipts={m.entries.map((entry) => ({ ...entry, paymentId: m.paymentId, max: m.balance + entry.amount }))}
                          onChanged={refresh}
                        />
                      </td>
                    </tr>
                  )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">
            The field starts at this month's balance. Change it for a part payment. Pay earlier dues by selecting that month.
          </p>
        </>
      )}
    </div>
  );
}

function PayCell({ member, busy, onPay }) {
  const [amount, setAmount] = useState(String(member.balance));
  const value = parseRupees(amount);
  const valid = value > 0 && value <= member.balance;

  function submit(event) {
    event.preventDefault();
    if (valid) onPay(value);
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2">
      <input
        className="input mt-0 w-28 py-1"
        inputMode="numeric"
        aria-label={`Amount received from ${member.name}`}
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      <button type="submit" className="btn py-1" disabled={busy || !valid}>
        Pay
      </button>
      {amount !== '' && !valid && <span className="text-xs text-red-700">Up to {money(member.balance)}</span>}
    </form>
  );
}
