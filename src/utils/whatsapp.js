import { day, money } from './format';

/** Plain text with *bold* headings and no emojis, built only from API values. */
export function scheduleText(group, schedule) {
  const fixed = schedule.method === 'fixed';
  const lines = [
    `*${group.name}*`,
    `Chit value: Rs. ${money(group.chitValue)}`,
    ...(group.groupCode ? [`Group code: ${group.groupCode}`] : []),
    `Months: ${group.members}`,
    `Members: ${group.seats}`,
    fixed
      ? 'Method: Fixed'
      : group.commissionAmount != null
        ? `Commission: Rs. ${money(schedule.commission)}`
        : `Commission: ${group.commissionPercent}% (Rs. ${money(schedule.commission)})`,
    `Start date: ${day(group.startDate)}`,
    '',
    '*Schedule (amount per member)*',
  ];
  for (const row of schedule.installments) {
    let note = '';
    if (fixed) note = row.payout ? ` (payout Rs. ${money(row.payout)})` : ' (company month)';
    else if (!row.hasAuction) note = ' (no auction)';
    else if (row.noBid) note = ' (not bid)';
    else if (row.auctionCompleted && schedule.method === 'discount') {
      note = ` (auction Rs. ${money(row.discount)}, winner gets Rs. ${money(row.payout)})`;
    } else if (row.auctionCompleted) note = ` (auction Rs. ${money(row.auctionEnd)})`;
    else if (row.isEstimate) note = ' (estimate)';
    lines.push(`*${row.installmentNo}.* ${day(row.date)} - Rs. ${money(row.perMemberAmount)}${note}`);
  }
  lines.push('', `*Total per member: Rs. ${money(schedule.totalPerMember)}*`);
  if (schedule.installments.some((r) => r.isEstimate)) {
    lines.push('Amounts marked estimate will change after the auction.');
  }
  return lines.join('\n');
}

export const whatsappLink = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;
