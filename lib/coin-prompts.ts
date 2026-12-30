/** Starter questions for one coin, used by the coin page and the assistant docked on it. */
export const coinPrompts = (symbol: string) => {
  const ticker = symbol.toUpperCase();
  return [
    `Why is ${ticker} moving today?`,
    `Latest ${ticker} news this week`,
    `Key ${ticker} support and resistance levels`,
    `Biggest risks for ${ticker} right now`,
  ];
};
