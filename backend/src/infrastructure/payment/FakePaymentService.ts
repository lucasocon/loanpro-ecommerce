import { IPaymentService, PaymentResult } from '../../domain/repositories/IPaymentService';

export class FakePaymentService implements IPaymentService {
  async charge(_total: number): Promise<PaymentResult> {
    await new Promise((resolve) => setTimeout(resolve, 100));
    return { success: true };
  }
}
