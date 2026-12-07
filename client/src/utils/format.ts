const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const moneyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const compactMoneyFmt = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});
const numberFmt = new Intl.NumberFormat('en-US');

export const formatDate = (iso: string) => dateFmt.format(new Date(iso));
/** Accepts numbers and Decimal strings from the API. */
export const formatMoney = (value: number | string) => moneyFmt.format(Number(value));
export const formatCompactMoney = (value: number) => compactMoneyFmt.format(value);
export const formatNumber = (value: number) => numberFmt.format(value);

/** "ACTIVE" → "Active" */
export const titleCase = (value: string) => value.charAt(0) + value.slice(1).toLowerCase();
