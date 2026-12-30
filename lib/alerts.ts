export type AlertDirection = "above" | "below";

/** Which way the price has to move to get there. Null when it is there already. */
export const alertDirection = (target: number, price: number): AlertDirection | null => (target > price ? "above" : target < price ? "below" : null);

export const alertReached = ({ direction, price }: { direction: AlertDirection; price: number }, now: number) => (direction === "above" ? now >= price : now <= price);
