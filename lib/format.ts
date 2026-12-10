const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const whole = new Intl.NumberFormat("en-US");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const money = (cents: number) => usd.format(Math.round(cents / 100));
/** Axis labels. Hand-rolled because Intl compact notation differs between Node and browsers. */
export function moneyCompact(cents: number) {
  const dollars = cents / 100;
  const trim = (n: number) => String(Number(n.toFixed(1)));
  if (Math.abs(dollars) >= 1_000_000) return `$${trim(dollars / 1_000_000)}M`;
  if (Math.abs(dollars) >= 1_000) return `$${trim(dollars / 1_000)}K`;
  return `$${Math.round(dollars)}`;
}
export const signedMoney = (cents: number) => `${cents < 0 ? "−" : "+"}${money(Math.abs(cents))}`;
export const count = (n: number) => whole.format(n);
export const percent = (ratio: number | null, digits = 1) => (ratio === null ? "n/a" : `${(ratio * 100).toFixed(digits)}%`);
export const signedPercent = (ratio: number, digits = 1) =>
  `${ratio < 0 ? "−" : "+"}${Math.abs(ratio * 100).toFixed(digits)}%`;
export const monthShort = (key: string) => MONTHS[Number(key.slice(5)) - 1];
export const monthLabel = (key: string) => `${MONTHS[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`;
export const monthLong = (key: string) => `${MONTHS_LONG[Number(key.slice(5)) - 1]} ${key.slice(0, 4)}`;
export const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;
