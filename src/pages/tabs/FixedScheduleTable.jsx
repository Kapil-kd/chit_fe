import { day, money } from '../../utils/format';

export default function FixedScheduleTable({ schedule, deleteFor }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Month</th>
            <th>Date</th>
            <th className="num">Installment</th>
            <th className="num">Kasar</th>
            <th className="num">Payout</th>
            <th>Taken by</th>
          </tr>
        </thead>
        <tbody>
          {schedule.installments.map((row) => (
            <tr key={row.installmentNo}>
              <td className="font-medium">{row.installmentNo}</td>
              <td>{day(row.date)}</td>
              <td className="num font-semibold">{money(row.perMemberAmount)}</td>
              <td className="num">{row.kasarPerMember ? money(row.kasarPerMember) : '-'}</td>
              <td className="num">{row.payout ? money(row.payout) : 'Company / registration'}</td>
              <td>
                {row.winnerName ?? '-'}
                {deleteFor(row)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-indigo-50 font-semibold">
            <td colSpan={2}>Total per member</td>
            <td className="num">{money(schedule.totalPerMember)}</td>
            <td className="num">{money(schedule.totalKasarPerMember)}</td>
            <td colSpan={2} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
