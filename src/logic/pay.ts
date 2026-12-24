// Take-home pay for a salaried employee under 60 in India, tax year April 2026 to March 2027.
// Whole rupees a year. Surcharge starts above ₹50 lakh of taxable income and isn't covered.

export interface Salary {
  ctc: number;
  basicShare: number;
  /** Money that only arrives if targets are met. It is taxed, but left out of the monthly figure. */
  variable: number;
  fullPf: boolean;
  gratuityInCtc: boolean;
  professionalTax: number;
  /** For the old regime: HRA, home loan interest, health insurance and so on. */
  exemptions: number;
  /** For the old regime: PPF, life insurance and similar, on top of your own PF. */
  savings: number;
}
export const maxCtc = 5_000_000;

type Slabs = [upTo: number, rate: number][];
const newSlabs: Slabs = [[400_000, 0], [800_000, 5], [1_200_000, 10], [1_600_000, 15], [2_000_000, 20], [2_400_000, 25], [Infinity, 30]];
const oldSlabs: Slabs = [[250_000, 0], [500_000, 5], [1_000_000, 20], [Infinity, 30]];
const cess = 1.04;

function onSlabs(income: number, slabs: Slabs): number {
  let tax = 0;
  let from = 0;
  for (const [upTo, rate] of slabs) {
    tax += (Math.max(0, Math.min(income, upTo) - from) * rate) / 100;
    from = upTo;
  }
  return tax;
}

export function newTax(taxable: number): number {
  const tax = onSlabs(taxable, newSlabs);
  if (taxable <= 1_200_000) return 0;
  // Just past ₹12 lakh, the tax can't be more than the amount you went over by.
  return Math.round(Math.min(tax, taxable - 1_200_000) * cess);
}
export function oldTax(taxable: number): number {
  return taxable <= 500_000 ? 0 : Math.round(onSlabs(taxable, oldSlabs) * cess);
}

export interface Regime {
  taxable: number;
  tax: number;
  monthly: number;
}
export interface TakeHome {
  basic: number;
  employerPf: number;
  gratuity: number;
  ownPf: number;
  gross: number;
  now: Regime;
  old: Regime;
}

export function takeHome(s: Salary): TakeHome {
  const fixed = Math.max(0, s.ctc - s.variable);
  const basic = Math.round((fixed * s.basicShare) / 100);
  const pfBase = s.fullPf ? basic : Math.min(basic, 180_000);
  const employerPf = Math.round(pfBase * 0.12);
  const ownPf = employerPf;
  const gratuity = s.gratuityInCtc ? Math.round((basic * 15) / 26 / 12) : 0;
  const gross = Math.max(0, fixed - employerPf - gratuity);
  const earned = gross + s.variable;
  const regime = (taxable: number, tax: number): Regime => {
    // Bonus tax comes out of the bonus, so the monthly figure carries only its own share.
    const share = earned ? gross / earned : 0;
    return { taxable, tax, monthly: Math.round((gross - ownPf - s.professionalTax - tax * share) / 12) };
  };
  const taxableNow = Math.max(0, earned - 75_000);
  const taxableOld = Math.max(0, earned - 50_000 - s.professionalTax - Math.min(150_000, ownPf + s.savings) - s.exemptions);
  return { basic, employerPf, gratuity, ownPf, gross, now: regime(taxableNow, newTax(taxableNow)), old: regime(taxableOld, oldTax(taxableOld)) };
}
