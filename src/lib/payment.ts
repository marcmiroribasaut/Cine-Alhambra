export type PaymentMethodType = "CARD" | "BIZUM" | "BOX_OFFICE";

export interface PaymentChargeInput {
  amountCents: number;
  method: PaymentMethodType;
  customerEmail: string;
  sessionId: string;
}

export interface PaymentChargeResult {
  approved: boolean;
  simulated: boolean;
  method: PaymentMethodType;
  reference: string;
  errorMessage?: string;
}

export interface PaymentProvider {
  readonly name: string;
  charge(input: PaymentChargeInput): Promise<PaymentChargeResult>;
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethodType, string> = {
  CARD: "Targeta bancària (pagament simulat)",
  BIZUM: "Bizum (pagament simulat)",
  BOX_OFFICE: "Taquilla física",
};

/**
 * Proveïdor de pagament simulat per a demostració de portfolio.
 * Per passar a producció real, només cal implementar aquesta mateixa interfície
 * `PaymentProvider` amb Stripe o Redsys i substituir `activePaymentProvider`.
 */
class SimulatedPaymentProvider implements PaymentProvider {
  readonly name = "simulated";

  async charge(input: PaymentChargeInput): Promise<PaymentChargeResult> {
    if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
      return {
        approved: false,
        simulated: true,
        method: input.method,
        reference: "",
        errorMessage: "L'import del pagament ha de ser positiu.",
      };
    }

    return {
      approved: true,
      simulated: true,
      method: input.method,
      reference: `SIM-${input.method}-${Date.now().toString(36).toUpperCase()}`,
    };
  }
}

const activePaymentProvider: PaymentProvider = new SimulatedPaymentProvider();

export async function processBookingPayment(
  input: PaymentChargeInput
): Promise<PaymentChargeResult> {
  return activePaymentProvider.charge(input);
}
