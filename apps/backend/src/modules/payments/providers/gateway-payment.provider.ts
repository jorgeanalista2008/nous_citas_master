import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import * as crypto from 'crypto';
import { IPaymentProvider, PaymentProviderResult } from '../interfaces/payment-provider.interface';
import { CreatePaymentPayload } from '@citassistema/shared-types';

@Injectable()
export class GatewayPaymentProvider implements IPaymentProvider {
  readonly providerName = 'gateway';

  async processPayment(
    _clinicId: string,
    _payload: CreatePaymentPayload,
  ): Promise<PaymentProviderResult> {
    throw new ServiceUnavailableException('El pago en línea no está disponible. Paga en recepción.');
  }

  verifyWebhookSignature(
    payload: string | Record<string, unknown>,
    signature: string,
    secret: string,
  ): boolean {
    if (!signature || !secret) {
      return false;
    }

    try {
      const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
      const computedHash = crypto
        .createHmac('sha256', secret)
        .update(payloadString)
        .digest('hex');

      // Use timingSafeEqual to protect against timing attacks
      const signatureBuffer = Buffer.from(signature, 'utf8');
      const hashBuffer = Buffer.from(computedHash, 'utf8');

      if (signatureBuffer.length !== hashBuffer.length) {
        return false;
      }

      return crypto.timingSafeEqual(signatureBuffer, hashBuffer);
    } catch {
      return false;
    }
  }
}
