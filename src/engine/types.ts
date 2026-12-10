/**
 * Engine types.
 *
 * Three shapes make up the engine's contract: what a projection is given
 * (`ProjectionInput`), what it records for each month it steps through
 * (`ProjectionMonth`), and what it hands back (`ProjectionResult`).
 *
 * Two properties are structural rather than conventional, and the types are
 * arranged to keep them that way:
 *
 *   1. The engine is pure. Everything it depends on is in `ProjectionInput`,
 *      including the date the projection starts from, so it never reads the
 *      clock and the same input always gives the same output.
 *   2. Every month says which rules produced it. A projection spanning forty
 *      years crosses rule changes, so `ruleSetId` on each month is what makes
 *      a figure explainable years later, and what a pinned shared link checks
 *      itself against.
 *
 * Money is in cents, everywhere, as whole numbers. CPF's own rules round to
 * the cent and to the dollar at defined points, and a projection that carried
 * fractional cents would drift away from CPF Board's worked examples.
 */

import type { FigureBasis } from '@/rules';
import type { CpfLifeEstimate } from './cpfLife';

/** A whole number of cents. `123_45` is $123.45. */
export type Cents = number;

/** A rate as a fraction, matching the rule set: `0.025` is 2.5%. */
export type Fraction = number;

/** A calendar month, `YYYY-MM`. Days never matter to the engine: it steps monthly. */
export type MonthStamp = string;

/**
 * The four CPF accounts. The Special Account exists below 55 and the
 * Retirement Account from 55; both are present in the type because a
 * projection spans the transition.
 */
export type AccountName = 'ordinary' | 'special' | 'medisave' | 'retirement';

/** An amount held in each account. */
export type AccountAmounts = Record<AccountName, Cents>;

/* Input -------------------------------------------------------------------- */

export type LoanKind = 'hdb-concessionary' | 'bank';

/**
 * The housing loan, drawn down in the month the property is bought and repaid
 * in equal monthly instalments over the tenure.
 *
 * The two kinds differ in where the rate comes from, and the type keeps that
 * straight: an HDB concessionary loan takes its rate from the rule set, where
 * it is pegged to the Ordinary Account rate, so it cannot be given one; a
 * bank loan has no published rate, so it cannot be left without one.
 */
export type LoanTerms =
  | {
      kind: 'hdb-concessionary';
      principal: Cents;
      tenureYears: number;
    }
  | {
      kind: 'bank';
      principal: Cents;
      tenureYears: number;
      /** Annual rate, as a fraction, held for the whole tenure. */
      interestRate: Fraction;
    };

/**
 * How the member pays for a property.
 *
 * Absent means no property in the projection, which is a supported scenario
 * and the baseline the housing scenarios are compared against.
 */
export interface HousingPlan {
  /** Age at which the property is bought. Never before the member's age at the start. */
  purchaseAge: number;
  price: Cents;
  /** The part of the downpayment taken from the Ordinary Account, decided by the user. */
  downpaymentFromOrdinaryAccount: Cents;
  /** Downpayment paid in cash. Recorded so the sources add up to the downpayment. */
  downpaymentFromCash: Cents;
  /**
   * A housing grant applied to the purchase, the rest of the downpayment.
   * Paid through the Ordinary Account, so it is CPF used for the property and
   * is refunded with accrued interest on sale. Entered by the member; the tool
   * does not assess eligibility. Zero or absent means none.
   */
  grant?: Cents;
  loan: LoanTerms;
  /** Whether monthly instalments are paid from the Ordinary Account or in cash. */
  instalmentsPaidFrom: 'ordinary-account' | 'cash';
  /**
   * Ordinary Account balance the member elects to keep rather than spend on
   * the property. An HDB-loan buyer may retain up to the rule set's
   * `hdbLoanRetentionCap`; a bank-loan buyer may retain any amount.
   */
  ordinaryAccountRetention?: Cents;
}

export interface AnnualBonus {
  /** Months of salary, e.g. 1.5. The Ordinary Wage of the month it is paid, before any ceiling. */
  monthsOfSalary: number;
  /** Calendar month it is paid in, 1 to 12. */
  paidInMonth: number;
}

/**
 * Selling the property, and buying the next one in the same month.
 *
 * The sale's order and the refund rules are in `sale.ts`. `next` is optional:
 * without it the member sells and owns no property afterwards.
 */
export interface PropertySale {
  /** Age at which the property is sold. After the purchase age, no later than the projection's end. */
  age: number;
  /** The expected sale price, entered by the member: a figure, not a forecast. */
  price: Cents;
  /** The next property, bought in the month of the sale. Its `purchaseAge` equals `age`. */
  next?: HousingPlan;
}

export interface VoluntaryRefund {
  /** Age at which the refund is made, in whole years. */
  age: number;
  /** The amount asked; the engine caps it at principal plus accrued interest. */
  amount: Cents;
}

export interface ProjectionInput {
  /**
   * The month the projection starts from. An explicit input, never
   * `Date.now()`: it is what makes a run reproducible and a shared link
   * render the same figures tomorrow.
   */
  startMonth: MonthStamp;
  /**
   * Age in years at `startMonth`, 16 to 70.
   *
   * This fixes the birthday month: the member is taken to turn `startAge` in
   * `startMonth`, and so to turn 55 exactly `(55 - startAge) * 12` months
   * later. The age-55 transition lands on that month, and CPF applies a new
   * age band's rates from the month after it. Asking for a birth date instead
   * would be more precise and more intrusive, so the engine takes the age the
   * interface already collects and states what it assumes.
   */
  startAge: number;
  /**
   * Age at which the projection stops, inclusive. v1 runs to 65.
   */
  endAge: number;
  openingBalances: AccountAmounts;
  /** Ordinary Wages for a month, before any ceiling. */
  monthlyOrdinaryWage: Cents;
  salaryGrowth: {
    /** Annual growth as a fraction. Zero is a valid, and honest, assumption. */
    rate: Fraction;
    /**
     * The month of the year the raise lands in. Stated rather than assumed,
     * because applying it in January or in the member's birthday month moves
     * the contribution figures by a visible amount over forty years.
     */
    appliedInMonth: number;
  };
  /**
   * A yearly bonus, an Additional Wage to CPF. Absent means none. Expressed
   * in months of that month's salary, so it grows with the salary, which is
   * how bonuses are usually quoted (a 13th month plus a variable bonus).
   */
  annualBonus?: AnnualBonus;
  housing?: HousingPlan;
  /** Selling `housing`, and any next purchase. Only with `housing`. */
  sale?: PropertySale;
  /**
   * Cash paid back into CPF against the home owned at the time, each at the
   * start of the month the member reaches that age. See `applyVoluntaryRefund`.
   */
  voluntaryRefunds?: readonly VoluntaryRefund[];
  /**
   * The id of the newest rule set the projection may use. Absent means every
   * rule set known. A shared link pins it, so the link keeps rendering the
   * figures it was made with after later rule sets are added; see
   * `resolveRuleSet`.
   */
  rulesAsAt?: string;
}

/* Monthly state ------------------------------------------------------------ */

/**
 * Contributions for one month.
 *
 * `total` is not always `employee + employer` of the uncapped wage: the wage
 * ceilings and the Annual Limit bite first, and CPF's rounding assigns the
 * remainder to the employer. The three are recorded as computed rather than
 * derived on display.
 */
export interface MonthlyContribution {
  /** Ordinary Wages actually subject to CPF this month, after the ceiling. */
  ordinaryWageSubjectToCpf: Cents;
  total: Cents;
  employee: Cents;
  employer: Cents;
  /** How the total was split across accounts: MediSave, then SA or RA, then the remainder. */
  allocation: AccountAmounts;
  /** Additional Wages paid this month (a bonus), before the AW ceiling. Zero in most months. */
  additionalWage: Cents;
  /** The part of it subject to CPF, after the AW ceiling. */
  additionalWageSubjectToCpf: Cents;
  /**
   * The part of `total`, `employee` and `employer` that is on the Additional
   * Wage. CPF rounds it on its own, so it is recorded rather than derived;
   * the rest is on the Ordinary Wage.
   */
  onAdditionalWage: { total: Cents; employee: Cents; employer: Cents };
}

/**
 * Interest for one month.
 *
 * CPF computes interest monthly but credits it annually, so a month holds two
 * different things: what it earned, and what was actually paid into the
 * accounts that month. Only the crediting month has a non-zero `credited`,
 * and balances change only then.
 */
export interface MonthlyInterest {
  /** Earned this month on each account's own balance. */
  baseAccrued: AccountAmounts;
  /**
   * Extra interest earned this month, by the account whose balance earned it.
   * This is not where it lands: interest earned on the Ordinary Account is
   * credited to the Special Account, or to the Retirement Account from 55.
   */
  extraAccruedOn: AccountAmounts;
  /** Extra interest earned this month, by the account it will be credited to. */
  extraAccruedTo: AccountAmounts;
  /** Interest paid into the accounts this month, base and extra together. */
  credited: AccountAmounts;
}

/**
 * MediSave held to the Basic Healthcare Sum for one month.
 *
 * Applied after the month's contribution and any interest credit have landed,
 * so whatever took MediSave over the cap, contribution or interest, is moved
 * on. Recorded every month, overflow or not, so the cap in force is always
 * visible and the move between accounts can be accounted for.
 */
export interface MedisaveOverflow {
  /**
   * The cap that applied: the BHS for the year while the member is below 65,
   * then the one in force in the year they turned 65.
   */
  basicHealthcareSum: Cents;
  /** Moved out of MediSave this month. Zero in most months. */
  amount: Cents;
  /** Where it went, by account. Adds up to `amount`. */
  to: AccountAmounts;
}

/**
 * The housing loan for one month.
 *
 * This is the debt alone: what was owed, what the instalment was and how it
 * split between interest and principal. Who paid the instalment, the Ordinary
 * Account or cash, is the CPF side of the story and lives in
 * `MonthlyHousing`.
 */
export interface MonthlyLoan {
  /** Annual rate charged this month, as a fraction. */
  rate: Fraction;
  /** Owed at the start of the month. */
  openingBalance: Cents;
  /** Borrowed this month: the principal in the month of purchase, zero after. */
  drawn: Cents;
  /**
   * Due this month. Zero in the month the loan is drawn, since the first
   * instalment falls due a month later. The last instalment is whatever
   * clears the balance exactly, so it can differ from the others by cents.
   */
  instalment: Cents;
  /** The part of the instalment that is interest: a month of the rate on the opening balance. */
  interest: Cents;
  /** The part that repays the loan. */
  principal: Cents;
  /** Owed at the end of the month: opening, plus drawn, less principal repaid. */
  closingBalance: Cents;
}

/** Housing position for one month. */
export interface MonthlyHousing {
  /** Taken from the Ordinary Account this month, for downpayment or instalment. */
  withdrawnFromOrdinaryAccount: Cents;
  /**
   * Paid in cash this month. A member who chose to pay from CPF still falls
   * back to cash when the Ordinary Account runs dry, and the projection has to
   * show that rather than let the account go negative.
   */
  paidInCash: Cents;
  /**
   * The part of `paidInCash` the member meant to pay from the Ordinary
   * Account but could not, because the account held too little above the
   * retained amount. Zero when the OA covered everything asked of it.
   */
  shortfallToCash: Cents;
  /**
   * The Ordinary Account balance kept back from housing payments this month:
   * the member's choice, capped for an HDB loan at the rule set's retention
   * limit. Withdrawals never take the OA below it.
   */
  ordinaryAccountRetention: Cents;
  /** Cumulative CPF principal used for the property, which is what must be refunded. */
  principalUsed: Cents;
  /** Interest that principal would have earned, compounded annually. */
  accruedInterest: Cents;
  /** `principalUsed + accruedInterest`: the refund due if the property were sold this month. */
  refundable: Cents;
  /** A housing grant applied this month, as CPF used for the property. Zero except at a purchase. */
  grantUsed: Cents;
  /** Cash paid back into CPF this month against the property. Zero in most months. */
  voluntaryRefund: Cents;
}

/* Events ------------------------------------------------------------------- */

/**
 * Things that happen to a projection, as data.
 *
 * The interface renders these as markers and row highlights, and the tests
 * assert on them, so they are values rather than log lines or side effects.
 * Each carries the figures that make it explainable on its own.
 */
export type ProjectionEvent =
  | {
      kind: 'property-purchased';
      fromOrdinaryAccount: Cents;
      fromCash: Cents;
      loanPrincipal: Cents;
      /** Housing grant applied, through CPF. Zero if none. */
      grant: Cents;
      /** True for a purchase made with a sale, in the same month. */
      afterSale: boolean;
    }
  | {
      /** Cash paid back into CPF against the property. See `applyVoluntaryRefund`. */
      kind: 'voluntary-housing-refund';
      asked: Cents;
      refunded: Cents;
      toPrincipal: Cents;
      toInterest: Cents;
      refundedToRetirement: Cents;
      refundedToOrdinary: Cents;
      /** Principal plus accrued interest after the refund. */
      refundableAfter: Cents;
    }
  | {
      /** The sale, applied in order: loan, then CPF refund, then cash. See `sale.ts`. */
      kind: 'property-sold';
      salePrice: Cents;
      outstandingLoan: Cents;
      refundDue: Cents;
      refunded: Cents;
      refundNotCovered: Cents;
      refundedToRetirement: Cents;
      refundedToOrdinary: Cents;
      cashProceeds: Cents;
    }
  | {
      /**
       * The six rule changes at 55, recorded as one event because they happen
       * together and in a fixed order: the Retirement Account is created, the
       * Special Account is transferred into it up to the Full Retirement Sum,
       * then the Ordinary Account tops it up, the Special Account closes, and
       * the contribution rates, allocation ratios and interest tiers change.
       */
      kind: 'age-55-transition';
      /** Special Account savings moved into the Retirement Account. */
      transferredFromSpecial: Cents;
      /** Ordinary Account savings moved into the Retirement Account, after the SA's. */
      transferredFromOrdinary: Cents;
      /**
       * Special Account savings the Retirement Account had no room for, moved
       * to the Ordinary Account when the Special Account closed.
       */
      specialAccountRemainderToOrdinary: Cents;
      /** The Retirement Account once formed: what it held before plus both transfers. */
      retirementAccount: Cents;
      /** The Full Retirement Sum for this member's cohort, which fixes at 55. */
      fullRetirementSum: Cents;
      /** Whether the Retirement Account holds the FRS once formed. */
      fullRetirementSumSetAside: boolean;
      /**
       * The first month the from-55 contribution rates, allocation ratios and
       * extra-interest tiers apply: the month after this one.
       */
      from55RulesApplyFrom: MonthStamp;
      /**
       * Savings above the retirement sum the member may withdraw. Reported,
       * never withdrawn: whether to take it is the member's decision, and a
       * projection that spent it would be answering a question nobody asked.
       */
      withdrawable: Cents;
    }
  | {
      /**
       * The first month MediSave reaches the Basic Healthcare Sum. Recorded
       * once, as a milestone: the BHS rises every January below 65, so the
       * account dips under it and refills each year, and marking every refill
       * would bury the moment it first happened.
       */
      kind: 'basic-healthcare-sum-reached';
      basicHealthcareSum: Cents;
      /** Moved out of MediSave that month. Zero if it landed exactly on the BHS. */
      overflow: Cents;
      /**
       * Where it went: the Special Account below 55 or the Retirement Account
       * from 55 until it holds the Full Retirement Sum, then the Ordinary
       * Account. A month can split between the two.
       */
      overflowTo: AccountAmounts;
    }
  | {
      /**
       * The first month after 55 that the Retirement Account holds the
       * member's Full Retirement Sum, when it did not at 55. Recorded once: a
       * Retirement Account formed at the FRS is already marked by the age-55
       * transition, and one that starts above it never crosses it.
       */
      kind: 'full-retirement-sum-reached';
      /** The cohort's Full Retirement Sum, fixed at 55. */
      fullRetirementSum: Cents;
      /** The Retirement Account at the end of that month. */
      retirementAccount: Cents;
    }
  | {
      /** The month the last instalment clears the loan. */
      kind: 'housing-loan-cleared';
      /** What was borrowed. */
      principal: Cents;
      /** How many monthly instalments it took. */
      instalmentsPaid: number;
      /** Total interest paid over the life of the loan, cash and CPF together. */
      totalInterestPaid: Cents;
    };

export type ProjectionEventKind = ProjectionEvent['kind'];

/* Monthly record ----------------------------------------------------------- */

export interface ProjectionMonth {
  month: MonthStamp;
  /**
   * Age in whole months, because the rules change on month boundaries rather
   * than birthdays: CPF applies a new age band's rates from the month after
   * the birthday month. Age in years is `Math.floor(ageInMonths / 12)`.
   */
  ageInMonths: number;
  /**
   * The rule set this month was computed under. Required on every month: the
   * engine resolves its rules per step, so a projection crossing a rule change
   * has months computed under different sets, and a figure that cannot name
   * its rules cannot be explained or re-checked.
   */
  ruleSetId: string;
  openingBalances: AccountAmounts;
  closingBalances: AccountAmounts;
  /** Ordinary Wages for this month, before the ceiling. */
  ordinaryWage: Cents;
  contribution: MonthlyContribution;
  interest: MonthlyInterest;
  medisaveOverflow: MedisaveOverflow;
  /**
   * Moves between accounts made by the age-55 rules this month, per account:
   * negative where money left, positive where it arrived, adding up to zero.
   * In the 55th birthday month this is the Retirement Account being formed.
   * After it, it is anything credited to the closed Special Account, such as
   * the December interest it earned before closing, being moved on. Zero in
   * every other month.
   */
  retirementTransfers: AccountAmounts;
  /** Present from the month the loan is drawn to the month it is cleared. */
  loan?: MonthlyLoan;
  housing?: MonthlyHousing;
  /** Empty in most months. Ordered as they occurred within the month. */
  events: readonly ProjectionEvent[];
}

/* Result ------------------------------------------------------------------- */

/** The headline figures the interface leads with, all drawn from the months below. */
export interface ProjectionSummary {
  /** Absent if the projection ends before 55. */
  atAge55?: {
    balances: AccountAmounts;
    /** Retirement Account against the sums in force for this cohort. */
    retirementAccount: Cents;
    basicRetirementSum: Cents;
    fullRetirementSum: Cents;
    /**
     * Whether the sums above are CPF Board's published figures for this
     * cohort or carried forward by the rule set's escalation assumption. The
     * interface must say which, since an assumed sum is not a CPF figure.
     */
    retirementSumsBasis: FigureBasis;
    withdrawable: Cents;
  };
  /**
   * CPF LIFE payout estimates from the Retirement Account at 65. Absent if the
   * projection does not reach 65. See `cpfLife.ts`.
   */
  cpfLife?: CpfLifeEstimate;
  atEnd: {
    balances: AccountAmounts;
    /** What would still be owed to CPF if the property were sold in the last month. */
    housingRefundable: Cents;
  };
  totals: {
    contributions: Cents;
    interest: Cents;
    /** CPF principal put into property over the projection. */
    housingWithdrawals: Cents;
  };
}

export interface ProjectionResult {
  /** Echoed back so a result is self-contained: a chart can be redrawn from it alone. */
  input: ProjectionInput;
  months: readonly ProjectionMonth[];
  summary: ProjectionSummary;
  /**
   * Every rule set used, oldest first, for the rules-as-at stamp. Usually one
   * entry; more than one means the projection crossed a rule change and the
   * interface says so.
   */
  ruleSetIds: readonly string[];
}
