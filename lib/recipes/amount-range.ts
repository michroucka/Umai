// A range needs a lower amount and an upper end above it; anything else is stored as a single amount.
export function normalizeAmountMax(
    amount: number | null | undefined,
    amountMax: number | null | undefined,
): number | null {
    if (!amount || amountMax == null || !(amountMax > amount)) return null;
    return amountMax;
}
