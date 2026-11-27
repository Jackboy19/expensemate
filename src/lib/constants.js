export const APP_NAME = 'ExpenseMate';
export const APP_TAGLINE = 'Split Expenses. Track Payments. Stay Sorted.';

export const EXPENSE_CATEGORIES = [
  { value: 'Food', label: 'Food', color: '#4f46e5', bg: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { value: 'Travel', label: 'Travel', color: '#0284c7', bg: 'bg-sky-50 text-sky-700 border-sky-200' },
  { value: 'Shopping', label: 'Shopping', color: '#db2777', bg: 'bg-pink-50 text-pink-700 border-pink-200' },
  { value: 'Accommodation', label: 'Accommodation', color: '#7c3aed', bg: 'bg-violet-50 text-violet-700 border-violet-200' },
  { value: 'Entertainment', label: 'Entertainment', color: '#ea580c', bg: 'bg-orange-50 text-orange-700 border-orange-200' },
  { value: 'Bills', label: 'Bills', color: '#dc2626', bg: 'bg-rose-50 text-rose-700 border-rose-200' },
  { value: 'Groceries', label: 'Groceries', color: '#059669', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'Education', label: 'Education', color: '#2563eb', bg: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'Healthcare', label: 'Healthcare', color: '#0d9488', bg: 'bg-teal-50 text-teal-700 border-teal-200' },
  { value: 'Others', label: 'Others', color: '#64748b', bg: 'bg-slate-100 text-slate-700 border-slate-200' },
];

export const CURRENCIES = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee (INR)', locale: 'en-IN' },
  { code: 'USD', symbol: '$', name: 'US Dollar (USD)', locale: 'en-US' },
  { code: 'EUR', symbol: '€', name: 'Euro (EUR)', locale: 'de-DE' },
  { code: 'GBP', symbol: '£', name: 'British Pound (GBP)', locale: 'en-GB' },
];

export const SPLIT_METHODS = [
  { value: 'equal', label: 'Equal Split', description: 'Divide total equally among selected participants' },
  { value: 'unequal', label: 'Unequal Split', description: 'Specify exact amount for each participant' },
  { value: 'percentage', label: 'Percentage Split', description: 'Assign percentage share (must total 100%)' },
];

export const AVATAR_COLORS = [
  '#4f46e5',
  '#7c3aed',
  '#0284c7',
  '#059669',
  '#d97706',
  '#dc2626',
  '#0d9488',
];
