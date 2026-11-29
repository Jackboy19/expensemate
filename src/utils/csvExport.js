import { paiseToRupees } from './currency';

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(filename, headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportExpensesToCsv(groupName, expenses, memberMap, currency = 'INR') {
  const headers = [
    'Date',
    'Title',
    'Category',
    'Amount (' + currency + ')',
    'Paid By',
    'Split Method',
    'Participants & Shares',
    'Description',
    'Notes',
  ];

  const rows = expenses.map((exp) => {
    const payer = memberMap.get(exp.paid_by);
    const payerLabel = payer ? `${payer.fullName} (${payer.usn})` : 'Member';
    const splitDetails = (exp.expense_splits || [])
      .map((s) => {
        const m = memberMap.get(s.user_id);
        return `${m?.fullName || 'Member'}: ${paiseToRupees(s.share_paise).toFixed(2)}`;
      })
      .join(' | ');

    return [
      exp.expense_date,
      exp.title,
      exp.category,
      paiseToRupees(exp.amount_paise).toFixed(2),
      payerLabel,
      exp.split_method,
      splitDetails,
      exp.description || '',
      exp.notes || '',
    ];
  });

  const safeSlug = (groupName || 'group').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  downloadCsv(`expensemate-${safeSlug}-expenses.csv`, headers, rows);
}

export function exportSettlementsToCsv(groupName, settlements, memberMap, currency = 'INR') {
  const headers = [
    'Date',
    'Payer',
    'Receiver',
    'Amount (' + currency + ')',
    'Status',
    'Note',
    'Reversal Reason',
  ];

  const rows = settlements.map((st) => {
    const payer = memberMap.get(st.payer_id);
    const receiver = memberMap.get(st.receiver_id);
    return [
      st.settlement_date,
      payer ? `${payer.fullName} (${payer.usn})` : 'Member',
      receiver ? `${receiver.fullName} (${receiver.usn})` : 'Member',
      paiseToRupees(st.amount_paise).toFixed(2),
      st.is_reversed ? 'Reversed' : 'Completed',
      st.note || '',
      st.reversal_reason || '',
    ];
  });

  const safeSlug = (groupName || 'group').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  downloadCsv(`expensemate-${safeSlug}-settlements.csv`, headers, rows);
}
