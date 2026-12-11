import { day, money, percent, rupee } from '../../utils/format';

export default function DiscountScheduleTable({ schedule, deleteFor }) {
  return (
    <div className="space-y-3">
      <p className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">
        Members bid up the amount taken off the chit. The winner receives the chit value less the final auction amount.
        That payout plus the commission of {rupee(schedule.commission)} is shared by all members, and what each saves on
        the full share is the <strong>kasar</strong>.
      </p>
      <p className="text-xs text-slate-500">
        Grey rows marked "estimate" have no auction yet and assume the start amount. All amounts are in rupees.
      </p>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Month</th>
              <th className="num">Balance months</th>
              <th className="num">Auction start</th>
              <th className="num">Auction end</th>
              <th className="num">Winner gets</th>
              <th className="num">Kasar per member</th>
              <th className="num">Per member</th>
              <th className="num">Interest/month</th>
            </tr>
          </thead>
          <tbody>
            {schedule.installments.map((row) => (
              <tr key={row.installmentNo} className={row.isEstimate ? 'bg-slate-50 text-slate-400' : ''}>
                <td>
                  <span className="font-medium">{row.installmentNo}</span>
                  <span className="block text-xs text-slate-400">{day(row.date)}</span>
                </td>
                <td className="num">{row.balanceMonths}</td>
                <td className="num">
                  {row.hasAuction ? money(row.discountStart) : 'No auction'}
                  {row.startPercent != null && <span className="block text-xs text-slate-400">{row.startPercent}% per month</span>}
                </td>
                <td className="num">
                  {money(row.discount)}
                  {row.isEstimate && <span className="block text-xs italic">estimate</span>}
                </td>
                <td className="num">
                  {money(row.payout)}
                  {row.winnerName && <span className="block text-xs text-slate-500">{row.winnerName}</span>}
                  {deleteFor(row)}
                </td>
                <td className="num">{row.kasarPerMember ? money(row.kasarPerMember) : '-'}</td>
                <td className="num font-semibold">{money(row.perMemberAmount)}</td>
                <td className="num">{percent(row.interestPerMonth)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-indigo-50 font-semibold">
              <td colSpan={6}>Total per member ({schedule.installments.length} months)</td>
              <td className="num">{money(schedule.totalPerMember)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
