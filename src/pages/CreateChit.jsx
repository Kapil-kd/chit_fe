import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import { useApi } from '../api/useApi';
import AddCustomer from '../components/AddCustomer';
import CustomerPicker from '../components/CustomerPicker';
import GroupNameInput from '../components/GroupNameInput';
import InterestTable from '../components/InterestTable';
import StartAmountTable, { emptyStart, startEntry } from '../components/StartAmountTable';
import { ErrorNote, Loading, Stat, Warning } from '../components/ui';
import { money, parseRupees, rupee, todayInput } from '../utils/format';

// `from` is the box last typed in (installment or kasar); the server fills in the other one.
// The payout and the commission work each other out: `payout` is null until it is typed, and
// typing a commission clears it again. `commissionIn` is the unit the commission was typed in.
const emptyRow = { installment: '', kasar: '', commission: '5', commissionIn: 'percent', payout: null, from: 'installment' };
const typedAmount = (row) => ({ [row.from]: parseRupees(row[row.from]) });
const resize = (rows, count) => Array.from({ length: count }, (_, i) => rows[i] ?? emptyRow);

/** What all the members pay in a month, or null until its installment or kasar is typed. */
function monthTotal(row, chitValue, months) {
  const typed = parseRupees(row[row.from]);
  if (typed === null) return null;
  return (row.from === 'kasar' ? Math.round(chitValue / months) - typed : typed) * months;
}

/** The typed commission in rupees, or NaN while the box is blank or not a number. */
function typedCommission(row, chitValue) {
  const text = row.commission.replace(/,/g, '').trim();
  const value = text === '' ? NaN : Number(text);
  return row.commissionIn === 'amount' ? value : (chitValue * value) / 100;
}

/** What a month's payout box shows: the typed figure, or the month's total less the commission. */
function payoutText(row, chitValue, months) {
  if (row.payout !== null) return row.payout;
  const total = monthTotal(row, chitValue, months);
  const commission = typedCommission(row, chitValue);
  if (total === null || !(commission >= 0)) return '';
  const payout = total - Math.round(commission);
  return payout > 0 ? String(payout) : '';
}

/** What a month's commission box shows, in the chosen unit: as typed, or worked out from the payout. */
function commissionText(row, unit, chitValue, months) {
  let commission;
  if (row.payout === null) {
    if (row.commissionIn === unit) return row.commission;
    commission = typedCommission(row, chitValue);
  } else {
    const total = monthTotal(row, chitValue, months);
    const payout = parseRupees(row.payout);
    commission = total === null || payout === null ? NaN : total - payout;
  }
  if (!Number.isFinite(commission)) return '';
  return String(unit === 'amount' ? Math.round(commission) : Math.round((commission / chitValue) * 10000) / 100);
}

export default function CreateChit() {
  const navigate = useNavigate();
  const { data: customers, error: customersError, reload: reloadCustomers } = useApi('/customers');
  const [method, setMethod] = useState('auction');
  // Each method keeps its own form and customers, so nothing typed in one shows up in another.
  const [forms, setForms] = useState(() => {
    const blank = {
      name: '',
      groupCode: '',
      chitType: 'regular',
      chitValue: '500000',
      months: '20',
      commissionType: 'percent',
      commission: '3',
      interestPercent: '',
      startDate: todayInput(),
    };
    return { auction: blank, discount: blank, fixed: blank };
  });
  const form = forms[method];
  const setForm = (change) => setForms((all) => ({ ...all, [method]: change(all[method]) }));
  const [selections, setSelections] = useState({ auction: [], discount: [], fixed: [] });
  const selected = selections[method];
  const setSelected = (next) =>
    setSelections((all) => ({ ...all, [method]: typeof next === 'function' ? next(all[method]) : next }));
  const [rows, setRows] = useState([]);
  const [startRows, setStartRows] = useState([]);
  const [monthOneAuction, setMonthOneAuction] = useState(true);
  // The number of members typed into a fixed chit; null until it is changed.
  const [typedSeats, setTypedSeats] = useState(null);
  // Whether the fixed table's commission column is in percent or rupees.
  const [commissionUnit, setCommissionUnit] = useState('percent');
  const [fill, setFill] = useState({ key: null, rows: [] });
  // The existing group picked from the name list, whose customers were copied.
  const [picked, setPicked] = useState(null);
  const lastPick = useRef(null);
  const [reply, setReply] = useState({ key: null, data: null, error: null });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const fixed = method === 'fixed';
  const discount = method === 'discount';
  const chitValue = parseRupees(form.chitValue);
  // `members` is what the API calls the number of months: every due is divided by it.
  const members = Number(form.months);
  const { commissionType } = form;
  const commissionValue =
    commissionType === 'amount' ? parseRupees(form.commission) : form.commission.trim() === '' ? NaN : Number(form.commission);
  const commissionReady = commissionValue !== null && Number.isFinite(commissionValue);
  const commissionFields = useMemo(
    () =>
      commissionType === 'amount'
        ? { commissionType, commissionAmount: commissionValue }
        : { commissionType, commissionPercent: commissionValue },
    [commissionType, commissionValue],
  );
  // Blank means the auction start is typed in each month.
  const interestPercent = form.interestPercent.trim() === '' ? null : Number(form.interestPercent);
  const sized = chitValue > 0 && Number.isInteger(members) && members >= 2 && members <= 200;
  const months = useMemo(() => (sized ? resize(rows, members) : []), [rows, members, sized]);

  // A fixed chit has no type to choose: kasar in month 1 means a member takes that month's
  // payout; without it, month 1 is the company's.
  const monthOneTyped = months[0] ? parseRupees(months[0][months[0].from]) : null;
  const monthOneKasar =
    monthOneTyped === null ? 0 : months[0].from === 'kasar' ? monthOneTyped : Math.round(chitValue / members) - monthOneTyped;
  const monthOnePays = monthOneKasar > 0;
  const chitType = fixed ? (monthOnePays ? 'regular' : 'company') : form.chitType;
  const company = chitType === 'company';
  // In a company chit the company holds one share, so one customer fewer joins.
  const usualSeats = company ? members - 1 : members;
  const editedSeats = fixed && typedSeats !== null;
  const seats = editedSeats ? Number(typedSeats) : usualSeats;
  const seatsValid = !editedSeats || (Number.isInteger(seats) && seats >= 1 && seats <= members);
  const auctionMonthOne = monthOneAuction && !company;

  const starts = useMemo(
    () => (sized ? Array.from({ length: members }, (_, i) => startRows[i] ?? emptyStart) : []),
    [startRows, members, sized],
  );
  const discountTerms = useMemo(
    () =>
      discount && sized && commissionReady
        ? { chitType, chitValue, members, ...commissionFields, interestPercent, monthOneAuction: auctionMonthOne }
        : null,
    [discount, sized, commissionReady, chitType, chitValue, members, commissionFields, interestPercent, auctionMonthOne],
  );

  // The request body for both the preview and the save, or null while the form is incomplete.
  const terms = useMemo(() => {
    if (!sized) return null;
    if (!fixed) {
      if (!commissionReady) return null;
      const base = { method, chitType, chitValue, members, ...commissionFields, monthOneAuction: auctionMonthOne };
      return discount ? { ...base, interestPercent, starts: starts.map(startEntry) } : base;
    }
    const noPayout = (i) => i === 0 && !monthOnePays;
    const schedule = months.map((row, i) => ({
      ...typedAmount(row),
      payout: noPayout(i) ? null : parseRupees(payoutText(row, chitValue, members)),
    }));
    const filled = months.every((row, i) => parseRupees(row[row.from]) !== null && (noPayout(i) || schedule[i].payout));
    if (!filled || !seatsValid) return null;
    return { method, chitType, chitValue, members, schedule, ...(editedSeats && { seats }) };
  }, [sized, fixed, discount, method, chitType, chitValue, members, commissionReady, commissionFields, interestPercent, auctionMonthOne, starts, months, monthOnePays, editedSeats, seats, seatsValid]);

  const termsJson = JSON.stringify(terms);

  // A reply counts only for the form as it is now. Right after a change (such as switching
  // method) the last reply is still in state, and it has a different shape.
  const preview = reply.key === termsJson ? reply : { data: null, error: null };

  // Live preview, calculated by the server so it always matches the saved chit.
  useEffect(() => {
    if (termsJson === 'null') return undefined;
    let current = true;
    const timer = setTimeout(() => {
      api
        .post('/chits/preview', JSON.parse(termsJson))
        .then((res) => current && setReply({ key: termsJson, data: res.data, error: null }))
        .catch((e) => current && setReply({ key: termsJson, data: null, error: errorMessage(e) }));
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [termsJson]);

  // Ask for the other half of each month as it is typed.
  const fillJson = JSON.stringify(fixed && sized ? { chitValue, members, rows: months.map(typedAmount) } : null);
  useEffect(() => {
    if (fillJson === 'null') return undefined;
    let current = true;
    const timer = setTimeout(() => {
      api
        .post('/chits/fill', JSON.parse(fillJson))
        .then((res) => current && setFill({ key: fillJson, rows: res.data }))
        .catch(() => current && setFill({ key: fillJson, rows: [] }));
    }, 200);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [fillJson]);

  const filled = fill.key === fillJson ? fill.rows : [];
  const fillError = filled.find((row) => row.error)?.error;

  /** What a month's installment or kasar box shows: the typed text, or the server's figure. */
  function boxValue(row, index, key) {
    if (row.from === key) return row[key];
    // The previous reply stays on screen while the next is on the way, so the box does not flicker.
    const value = fill.rows[index]?.[key === 'kasar' ? 'kasarPerMember' : 'installment'];
    return String(value ?? '');
  }

  const set = (key) => (event) => {
    setForm((f) => ({ ...f, [key]: event.target.value }));
  };

  function setCell(index, key, value) {
    setRows(
      months.map((row, i) => {
        if (i !== index) return row;
        const from = key === 'installment' || key === 'kasar' ? key : row.from;
        // A new commission works the payout out again, replacing a typed one.
        return { ...row, [key]: value, from, ...(key === 'commission' && { commissionIn: commissionUnit, payout: null }) };
      }),
    );
  }

  /** Starts the new group with the same customers as an existing one. */
  async function pickGroup(group) {
    lastPick.current = group._id;
    setPicked({ group, copied: null, error: null });
    try {
      const res = await api.get(`/chits/${group._id}/members`);
      // Another group may have been picked while this one was loading.
      if (lastPick.current !== group._id) return;
      const ids = res.data.map((m) => m.customerId).filter(Boolean);
      const copied = ids.slice(0, sized && seatsValid ? seats : ids.length);
      setSelected(copied);
      setPicked({ group, copied: copied.length, left: ids.length - copied.length, error: null });
    } catch (e) {
      if (lastPick.current === group._id) setPicked({ group, copied: null, error: errorMessage(e) });
    }
  }

  // The note goes away once the name or method no longer matches what was picked.
  const note = picked && picked.group.name === form.name && picked.group.method === method ? picked : null;

  async function submit(event) {
    event.preventDefault();
    if (sized && !seatsValid) {
      setError(`Members must be from 1 to ${members}.`);
      return;
    }
    if (!terms) {
      const missing = months.flatMap((row, i) => {
        const needsPayout = i > 0 || monthOnePays;
        const done = parseRupees(row[row.from]) !== null && (!needsPayout || parseRupees(payoutText(row, chitValue, members)));
        return done ? [] : [i + 1];
      });
      setError(
        fixed && missing.length
          ? `Fill in the installment and payout for ${missing.length === 1 ? 'month' : 'months'} ${missing.join(', ')}.`
          : 'Enter the chit value, months and commission.',
      );
      return;
    }
    if (selected.length > seats) {
      setError(`Select at most ${seats} customers.`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { name, groupCode, startDate } = form;
      const res = await api.post('/chits', { ...terms, name, groupCode, startDate, customerIds: selected });
      navigate(selected.length === seats ? `/chits/${res.data._id}` : `/chits/${res.data._id}/members`);
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  return (
    // An auction chit has the interest amounts beside the form, so it uses the full width.
    <div className={`mx-auto space-y-4 ${method === 'auction' ? '' : 'max-w-3xl'}`}>
      <h1 className="text-2xl font-semibold">Create chit group</h1>
      <form onSubmit={submit} className={method === 'auction' ? 'grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]' : ''}>
        <div className="min-w-0 space-y-4">
        <div className="card grid gap-4 sm:grid-cols-2">
          <fieldset className="sm:col-span-2">
            <legend className="label">Method</legend>
            <div className="mt-1 flex flex-wrap gap-4 text-sm">
              {[
                ['auction', 'Auction', 'Start worked out from the factor'],
                ['fixed', 'Fixed', 'Installments and payouts set in advance'],
              ].map(([value, title, hint]) => (
                <label key={value} className="flex cursor-pointer items-center gap-2">
                  <input type="radio" name="method" checked={method === value} onChange={() => {
                      setMethod(value);
                      setError(null);
                    }}
                  />
                  <span>
                    <strong>{title}</strong> <span className="text-slate-500">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <GroupNameInput method={method} value={form.name} onChange={(name) => setForm((f) => ({ ...f, name }))} onPick={pickGroup} />
          <label className="label">
            Group code
            <input className="input uppercase" value={form.groupCode} onChange={set('groupCode')} placeholder="DW-01" required maxLength={20} />
          </label>
          {note && (
            <div className="space-y-2 sm:col-span-2">
              <ErrorNote message={note.error} />
              {note.group.status !== 'completed' && (
                <Warning>
                  <strong>{note.group.name}</strong>
                  {note.group.groupCode && ` (${note.group.groupCode})`} is not closed yet: month{' '}
                  {note.group.currentInstallmentNo} of {note.group.members}, pending dues {rupee(note.group.pendingDues)}.
                </Warning>
              )}
              {note.copied !== null && (
                <p role="status" className="text-sm text-slate-600">
                  {note.copied === 0
                    ? 'That group has no members to copy.'
                    : `${note.copied} ${note.copied === 1 ? 'customer' : 'customers'} from that group ${note.copied === 1 ? 'is' : 'are'} selected below. You can change the selection.`}
                  {note.left > 0 && ` ${note.left} did not fit in this group.`}
                </p>
              )}
            </div>
          )}
          {!fixed && (
            <label className="label sm:col-span-2">
              Chit type
              <select className="input" value={form.chitType} onChange={set('chitType')}>
                <option value="regular">Not company chit</option>
                <option value="company">Company chit - The first installment is the company’s</option>
              </select>
            </label>
          )}
          {!fixed &&
            (company ? (
              <p className="text-sm text-slate-600 sm:col-span-2">
                The first installment goes to the company: no auction and no kasar. {sized && `${seats} members join.`}
              </p>
            ) : (
              <fieldset className="sm:col-span-2">
                <legend className="label">1st installment</legend>
                <div className="mt-1 flex flex-wrap gap-4 text-sm">
                  {[
                    [true, '1st auction', 'Bidding starts from the first due, with kasar'],
                    [false, '1st no auction', 'Everyone pays in full, no kasar'],
                  ].map(([value, title, hint]) => (
                    <label key={title} className="flex cursor-pointer items-center gap-2">
                      <input type="radio" name="monthOne" checked={monthOneAuction === value} onChange={() => setMonthOneAuction(value)} />
                      <span>
                        <strong>{title}</strong> <span className="text-slate-500">{hint}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          <label className="label">
            Chit value (₹)
            <input className="input" inputMode="numeric" value={form.chitValue} onChange={set('chitValue')} required />
            <span className="text-xs font-normal text-slate-500">{chitValue ? rupee(chitValue) : 'Whole rupees'}</span>
          </label>
          <label className="label">
            Months
            <input className="input" type="number" min="2" max="200" step="1" value={form.months} onChange={set('months')} required />
            <span className="text-xs font-normal text-slate-500">Each due is divided into this many shares</span>
          </label>
          <label className="label">
            Members
            {fixed ? (
              <>
                <input
                  className="input"
                  type="number"
                  min="1"
                  max={form.months}
                  step="1"
                  value={typedSeats ?? (sized ? usualSeats : '')}
                  onChange={(e) => setTypedSeats(e.target.value)}
                  required
                />
                {sized && !seatsValid && <span className="text-xs font-normal text-red-600">Members must be from 1 to {members}</span>}
              </>
            ) : (
              <>
                <input className="input bg-slate-100" value={sized ? seats : ''} readOnly />
                <span className="text-xs font-normal text-slate-500">
                  {company ? 'One less than the months: the company holds a share' : 'Same as the months'}
                </span>
              </>
            )}
          </label>
          {!fixed && (
            <div className="label">
              Commission
              <div className="flex gap-2">
                <select
                  className="input w-36"
                  aria-label="Commission type"
                  value={form.commissionType}
                  // The old figure means something else in the other unit, so clear it.
                  onChange={(e) => setForm((f) => ({ ...f, commissionType: e.target.value, commission: '' }))}
                >
                  <option value="percent">Percentage</option>
                  <option value="amount">Amount</option>
                </select>
                <input
                  className="input"
                  inputMode="decimal"
                  aria-label={commissionType === 'amount' ? 'Commission amount in rupees' : 'Commission percentage'}
                  placeholder={commissionType === 'amount' ? '₹ 15000' : '% 3'}
                  value={form.commission}
                  onChange={set('commission')}
                  required
                />
              </div>
            </div>
          )}
          {discount && (
            <label className="label">
              Interest per balance month (%)
              <input className="input" type="number" min="0" max="100" step="0.01" value={form.interestPercent} onChange={set('interestPercent')} placeholder="Optional" />
              <span className="text-xs font-normal text-slate-500">Suggests each auction start. Leave blank to type it each month.</span>
            </label>
          )}
          <label className="label">
            Start date (month 1)
            <input className="input" type="date" value={form.startDate} onChange={set('startDate')} required />
          </label>

          {!fixed && (
            <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
              <Stat label="Commission" value={preview.data ? rupee(preview.data.commission) : '-'} />
              <Stat label="Amount after commission" value={preview.data ? rupee(preview.data.amountAfterCommission) : '-'} />
              {discount && (
                <Stat
                  label={`Month ${auctionMonthOne ? 1 : 2} auction start`}
                  value={preview.data ? rupee(preview.data.installments?.[auctionMonthOne ? 0 : 1]?.discountStart) : '-'}
                />
              )}
            </div>
          )}
        </div>

        {discount && <StartAmountTable terms={discountTerms} rows={starts} onChange={setStartRows} />}

        {fixed && sized && <ErrorNote message={fillError} />}

        {fixed && sized && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Installment per member (₹)</th>
                  <th>Kasar per member (₹)</th>
                  <th>
                    <div className="flex items-center gap-1">
                      Commission
                      <select className="input mt-0 w-16 px-1" aria-label="Commission column unit" value={commissionUnit} onChange={(e) => setCommissionUnit(e.target.value)}>
                        <option value="percent">%</option>
                        <option value="amount">₹</option>
                      </select>
                    </div>
                  </th>
                  <th>Payout (₹)</th>
                </tr>
              </thead>
              <tbody>
                {months.map((row, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>
                      <input className="input mt-0 w-32" inputMode="numeric" aria-label={`Month ${i + 1} installment`} value={boxValue(row, i, 'installment')} onChange={(e) => setCell(i, 'installment', e.target.value)} />
                    </td>
                    <td>
                      <input className="input mt-0 w-28" inputMode="numeric" aria-label={`Month ${i + 1} kasar`} value={boxValue(row, i, 'kasar')} onChange={(e) => setCell(i, 'kasar', e.target.value)} />
                    </td>
                    <td>
                      {i === 0 && !monthOnePays ? (
                        <span className="text-slate-500">-</span>
                      ) : (
                        <input
                          className="input mt-0 w-24"
                          inputMode="decimal"
                          aria-label={`Month ${i + 1} commission ${commissionUnit === 'amount' ? 'amount' : 'percentage'}`}
                          value={commissionText(row, commissionUnit, chitValue, members)}
                          onChange={(e) => setCell(i, 'commission', e.target.value)}
                        />
                      )}
                    </td>
                    <td>
                      {i === 0 && !monthOnePays ? (
                        <span className="text-slate-500">Company / registration</span>
                      ) : (
                        <input className="input mt-0 w-32" inputMode="numeric" aria-label={`Month ${i + 1} payout`} value={payoutText(row, chitValue, members)} onChange={(e) => setCell(i, 'payout', e.target.value)} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-indigo-50 font-semibold">
                  <td>Total</td>
                  <td>{preview.data ? money(preview.data.totalPerMember) : '-'}</td>
                  <td>{preview.data ? money(preview.data.totalKasarPerMember) : '-'}</td>
                  <td />
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <div className="card space-y-2">
          <h2 className="font-semibold">Members from your customer list</h2>
          <p className="text-sm text-slate-600">Pick them now, or add them later from the Members tab.</p>
          <AddCustomer
            onAdded={(customer) => {
              reloadCustomers();
              // Ticked straight away, if there is still a place for them.
              const places = sized && seatsValid ? seats : 0;
              setSelected((ids) => (ids.length < places ? [...ids, customer._id] : ids));
            }}
          />
          {customers ? (
            <CustomerPicker customers={customers} selected={selected} onChange={setSelected} max={sized && seatsValid ? seats : 0} />
          ) : (
            <Loading error={customersError} />
          )}
        </div>

        <ErrorNote message={error || preview.error} />
        <button type="submit" className="btn" disabled={saving}>
          {saving ? 'Creating…' : 'Create group'}
        </button>
        </div>

        {method === 'auction' && (
          // Stays in view while the form is scrolled.
          <aside className="min-w-0 lg:sticky lg:top-4">
            <InterestTable terms={terms} />
          </aside>
        )}
      </form>
    </div>
  );
}
