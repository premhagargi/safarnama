const plain = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** ₹1,07,800: Indian grouping, no paise. */
export const rupees = (n: number) => `₹${plain.format(Math.round(n))}`;
