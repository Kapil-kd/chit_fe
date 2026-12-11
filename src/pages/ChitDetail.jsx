import { useState } from 'react';
import { NavLink, Outlet, useParams } from 'react-router-dom';
import { api, errorMessage } from '../api/client';
import { useApi } from '../api/useApi';
import { Badge, ErrorNote, Loading, Stat } from '../components/ui';
import { day, rupee } from '../utils/format';
import { scheduleText, whatsappLink } from '../utils/whatsapp';

const TABS = [
  { to: '', label: 'Schedule' },
  { to: 'members', label: 'Members' },
  { to: 'auction', label: 'Auction' },
  { to: 'payments', label: 'Payments' },
];

export default function ChitDetail() {
  const { id } = useParams();
  const { data: group, error, reload } = useApi(`/chits/${id}`);
  const [shareError, setShareError] = useState(null);

  async function share() {
    setShareError(null);
    // Open the tab during the click, otherwise pop-up blockers stop it after the request.
    const tab = window.open('', '_blank');
    try {
      const { data: schedule } = await api.get(`/chits/${id}/schedule`);
      const link = whatsappLink(scheduleText(group, schedule));
      if (tab) {
        tab.opener = null;
        tab.location.href = link;
      } else {
        window.location.href = link;
      }
    } catch (e) {
      tab?.close();
      setShareError(errorMessage(e));
    }
  }

  if (!group) return <Loading error={error} />;
  const fixed = group.method === 'fixed';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-semibold sm:text-2xl">
            {group.name} <Badge status={group.status} />
          </h1>
          <p className="text-sm text-slate-600">
            {group.groupCode && `${group.groupCode} · `}
            {rupee(group.chitValue)} · {group.members} months · {group.seats} members{group.chitType === 'company' && ' · company chit'} ·{' '}
            {fixed
              ? 'fixed method'
              : `${group.method === 'discount' ? 'discount auction, ' : ''}${group.commissionAmount != null ? rupee(group.commissionAmount) : `${group.commissionPercent}%`} commission`}{' '}
            · starts{' '}
            {day(group.startDate)}
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={share}>
          Share on WhatsApp
        </button>
      </div>
      <ErrorNote message={shareError} />

      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {fixed ? (
          <>
            <Stat label="Total per member" value={rupee(group.totalPerMember)} />
            <Stat label="Current month" value={`${group.currentInstallmentNo} of ${group.members}`} />
          </>
        ) : (
          <>
            <Stat label="Commission" value={rupee(group.commission)} />
            <Stat label="After commission" value={rupee(group.amountAfterCommission)} />
          </>
        )}
        <Stat label="Collected" value={rupee(group.totalCollection)} />
        <Stat label="Pending dues" value={rupee(group.pendingDues)} hint={`${group.memberCount} of ${group.seats} members added`} />
      </div>

      <nav className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((tab) => (
          <NavLink
            key={tab.label}
            to={tab.to ? `/chits/${id}/${tab.to}` : `/chits/${id}`}
            end
            className={({ isActive }) =>
              `flex-1 border-b-2 px-2 py-2 text-center text-sm font-medium sm:flex-none sm:px-4 ${isActive ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-600 hover:text-slate-900'}`
            }
          >
            {fixed && tab.to === 'auction' ? 'Payout' : tab.label}
          </NavLink>
        ))}
      </nav>

      <Outlet key={id} context={{ group, reloadGroup: reload }} />
    </div>
  );
}
