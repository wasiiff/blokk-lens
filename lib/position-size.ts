/** How much to buy so that hitting the stop loses exactly `riskPercent` of the account. */
export function positionSize({ accountSize, riskPercent, entry, stop }: { accountSize: number; riskPercent: number; entry: number; stop: number }) {
    const atRisk = accountSize * (riskPercent / 100);
    const units = atRisk / Math.abs(entry - stop);
    const value = units * entry;
    return { atRisk, units, value, stopDistancePercent: (Math.abs(entry - stop) / entry) * 100, leverageNeeded: value > accountSize ? value / accountSize : null };
}
