import { useOutletContext } from 'react-router-dom';
import { useApi } from '../../api/useApi';
import DeleteAuction from '../../components/DeleteAuction';
import { KasarHelp, Loading } from '../../components/ui';
import { day, factor, money, percent } from '../../utils/format';
import FixedScheduleTable from './FixedScheduleTable';
import DiscountScheduleTable from './DiscountScheduleTable';

export default function ScheduleTab() {
  const { group, reloadGroup } = useOutletContext();
  const { data, error, reload } = useApi(`/chits/${group._id}/schedule`);
  if (!data) return <Loading error={error} />;
  /** The delete link under a month that has something recorded. */
  const deleteFor = (row) =>
    row.auctionCompleted && (
      <DeleteAuction
        key={row.installmentNo}
        chitId={group._id}
        installmentNo={row.installmentNo}
        what={data.method === 'fixed' ? 'payout' : 'auction'}
        onDeleted={() => {
          reload();
          reloadGroup();
        }}
      />
    );
  if (data.method === 'fixed') return <FixedScheduleTable schedule={data} deleteFor={deleteFor} />;
  if (data.method === 'discount') return <DiscountScheduleTable schedule={data} deleteFor={deleteFor} />;

  return (
    <div className="space-y-3">
      <KasarHelp />
      <p className="text-xs text-slate-500">
        Grey rows marked "estimate" have no final bid yet and assume the auction start. All amounts are in rupees. Rows marked "bid" show the
        bids as they were entered: the amount the member gives up.
      </p>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Inst</th>
              <th className="num">Balance months</th>
              <th className="num">Percentage</th>
              <th className="num">Factor</th>
              <th className="num">Auction start</th>
              <th className="num">Kasar (start)</th>
              <th className="num">Auction end</th>
              <th className="num">Kasar (final)</th>
              <th className="num">Per member</th>
              <th className="num">Interest/month</th>
            </tr>
          </thead>
          <tbody>
            {data.installments.map((row) => (
              <tr key={row.installmentNo} className={row.isEstimate ? 'bg-slate-50 text-slate-400' : ''}>
                <td>
                  <span className="font-medium">{row.installmentNo}</span>
                  <span className="block text-xs text-slate-400">{day(row.date)}</span>
                </td>
                <td className="num">{row.balanceMonths}</td>
                <td className="num">{row.hasAuction && !row.isLast ? percent(row.byBid ? row.bidStartPercent : row.percentPerMonth) : '-'}</td>
                <td className="num">{row.byBid ? '-' : factor(row.factor)}</td>
                <td className="num">
                  {row.hasAuction ? money(row.byBid ? row.bidStart : row.auctionStart) : 'No auction'}
                  {row.byBid && <span className="block text-xs text-slate-500">bid</span>}
                </td>
                <td className="num">{money(row.kasarAtStart)}</td>
                <td className="num">
                  {money(row.byBid ? row.bidEnd : row.auctionEnd)}
                  {row.byBid && <span className="block text-xs text-slate-500">bid</span>}
                  {row.isEstimate && <span className="block text-xs italic">estimate</span>}
                  {row.winnerName && <span className="block text-xs text-slate-500">{row.winnerName}</span>}
                  {deleteFor(row)}
                </td>
                <td className="num">{money(row.kasarFinal)}</td>
                <td className="num font-semibold">{money(row.perMemberAmount)}</td>
                <td className="num">{percent(row.interestPerMonth)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-indigo-50 font-semibold">
              <td colSpan={8}>Total per member ({data.installments.length} months)</td>
              <td className="num">{money(data.totalPerMember)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
