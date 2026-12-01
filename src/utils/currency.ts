/**
 * Format an integer Naira amount consistently using tabular Nigerian locale grouping.
 */
export function formatNaira(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = new Intl.NumberFormat('en-NG', {
    maximumFractionDigits: 0,
  }).format(rounded);
  return `₦${formatted}`;
}

/**
 * Estimate indicative BNPL upfront deposit (20%) and monthly installment.
 */
export function calculateBnplPlan(totalNaira: number, months: 3 | 6 | 12) {
  if (totalNaira <= 0) {
    return { depositNaira: 0, monthlyNaira: 0, totalRepayableNaira: 0 };
  }
  const depositNaira = Math.round(totalNaira * 0.2);
  const principal = totalNaira - depositNaira;
  const monthlyRate = 0.032; // indicative partner financing fee per month
  const totalInterest = Math.round(principal * monthlyRate * months);
  const monthlyNaira = Math.round((principal + totalInterest) / months);
  return {
    depositNaira,
    monthlyNaira,
    totalRepayableNaira: depositNaira + monthlyNaira * months,
  };
}

/**
 * Recommend minimum inverter size (kVA) assuming 0.8 power factor and 25% headroom.
 */
export function recommendInverterKva(runningWatts: number, peakSurgeWatts: number): number {
  if (runningWatts <= 0 && peakSurgeWatts <= 0) return 0;
  const continuousKva = (runningWatts * 1.25) / 800;
  const surgeKva = peakSurgeWatts / 1600;
  const required = Math.max(continuousKva, surgeKva);
  const standardSizes = [1, 1.5, 2.5, 3.5, 5, 7.5, 10, 15];
  return standardSizes.find((size) => size >= required) ?? Math.ceil(required);
}
