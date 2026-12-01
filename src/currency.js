const lkrFormatter = new Intl.NumberFormat('en-LK', {
  style: 'currency',
  currency: 'LKR',
  currencyDisplay: 'code',
  maximumFractionDigits: 0,
});

export default function formatLkr(amountInCents) {
  return lkrFormatter.format(amountInCents / 100);
}
