import type { LeadStatus } from '../shared/schema';

export function statusTextColor(status: LeadStatus): string {
  switch (status) {
    case 'Hot':
      return 'text-[#F25C54]';
    case 'Warm':
      return 'text-[#F59E0B]';
    case 'Closed':
      return 'text-[#00A884]';
    case 'DNC':
      return 'text-[#8696A0]';
    default:
      return 'text-[#53BDEB]';
  }
}

export function statusBorderColor(status: LeadStatus): string {
  switch (status) {
    case 'Hot':
      return 'border-[#F25C54]/40 bg-[#F25C54]/10 text-[#F25C54]';
    case 'Warm':
      return 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]';
    case 'Closed':
      return 'border-[#00A884]/40 bg-[#00A884]/10 text-[#00A884]';
    case 'DNC':
      return 'border-[#8696A0]/40 bg-[#8696A0]/10 text-[#8696A0]';
    default:
      return 'border-[#53BDEB]/40 bg-[#53BDEB]/10 text-[#53BDEB]';
  }
}

export function formatShortTime(date: Date | null): string {
  if (!date) return '';
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  if (isToday) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
