// DCF valuation core logic (TypeScript)
// Assumptions: annual cash flows, WACC discount, terminal value via Gordon Growth or exit multiple
// All numbers are in base currency units

export interface DcfInputs {
  cashFlows: number[]; // projected free cash flows per year
  discountRate: number; // WACC as decimal (e.g., 0.10)
  terminalGrowthRate?: number; // g for Gordon Growth (optional)
  terminalMultiple?: number; // EV/FCF multiple for exit multiple (optional)
  terminalYear?: number; // index (1-based) or length of cashFlows for terminal valuation point
  netDebt?: number; // enterprise to equity bridge (optional)
  sharesOutstanding?: number; // for per-share value (optional)
}

export interface DcfResult {
  pvCashFlows: number[];
  pvTerminalValue: number;
  enterpriseValue: number;
  equityValue?: number;
  valuePerShare?: number;
}

function discountFactor(rate: number, yearIndex: number): number {
  return 1 / Math.pow(1 + rate, yearIndex);
}

export function computeTerminalValueCF(
  lastCashFlow: number,
  discountRate: number,
  terminalGrowthRate: number
): number {
  if (terminalGrowthRate >= discountRate) {
    throw new Error("Terminal growth must be less than discount rate");
  }
  return (lastCashFlow * (1 + terminalGrowthRate)) / (discountRate - terminalGrowthRate);
}

export function computeDCF(inputs: DcfInputs): DcfResult {
  const {
    cashFlows,
    discountRate,
    terminalGrowthRate,
    terminalMultiple,
    terminalYear,
    netDebt,
    sharesOutstanding,
  } = inputs;

  if (!cashFlows || cashFlows.length === 0) {
    throw new Error("cashFlows required");
  }
  if (discountRate <= 0) {
    throw new Error("discountRate must be > 0");
  }

  const pvCashFlows: number[] = cashFlows.map((cf, i) => cf * discountFactor(discountRate, i + 1));

  // Terminal Value at terminalYear (defaults to end of projection)
  const tYear = terminalYear ?? cashFlows.length;
  const lastCFIndex = Math.min(Math.max(tYear - 1, 0), cashFlows.length - 1);
  const lastCF = cashFlows[lastCFIndex];

  let terminalValue = 0;
  if (typeof lastCF === "number" && Number.isFinite(lastCF)) {
    if (typeof terminalGrowthRate === "number") {
      terminalValue = computeTerminalValueCF(lastCF, discountRate, terminalGrowthRate);
    } else if (typeof terminalMultiple === "number") {
      terminalValue = lastCF * terminalMultiple;
    }
  }

  const pvTerminalValue = terminalValue * discountFactor(discountRate, Math.max(tYear, 1));
  const enterpriseValue = pvCashFlows.reduce((a, b) => a + b, 0) + pvTerminalValue;

  const result: DcfResult = {
    pvCashFlows,
    pvTerminalValue,
    enterpriseValue,
  };

  if (typeof netDebt === "number") {
    const equityValue = enterpriseValue - netDebt;
    result.equityValue = equityValue;
    if (typeof sharesOutstanding === "number" && sharesOutstanding > 0) {
      result.valuePerShare = equityValue / sharesOutstanding;
    }
  }

  return result;
}
