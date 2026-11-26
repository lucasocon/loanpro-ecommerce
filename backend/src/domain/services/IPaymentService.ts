export interface PaymentResult {
  success: boolean;
}

export interface IPaymentService {
  charge(total: number): Promise<PaymentResult>;
}
