import { BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';

export interface AppointmentActionTokenPayload {
  appointmentId: string;
  clinicId: string;
}

function getSigningSecret(): string {
  return process.env.JWT_SECRET || 'citassistema-jwt-secret-key-2026';
}

export function signAppointmentActionToken(
  payload: AppointmentActionTokenPayload,
  ttlDays = 30,
): string {
  const data = {
    a: payload.appointmentId,
    c: payload.clinicId,
    exp: Date.now() + ttlDays * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAppointmentActionToken(token: string): AppointmentActionTokenPayload {
  if (!token || !token.includes('.')) {
    throw new BadRequestException('Enlace de gestión de cita inválido.');
  }

  const [encoded, providedSig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig || '', 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new BadRequestException('Enlace de gestión de cita inválido o manipulado.');
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      a?: string;
      c?: string;
      exp?: number;
    };
    if (!parsed.a || !parsed.c || !parsed.exp || parsed.exp < Date.now()) {
      throw new BadRequestException('El enlace de gestión de cita ha expirado.');
    }
    return { appointmentId: parsed.a, clinicId: parsed.c };
  } catch (err) {
    if (err instanceof BadRequestException) throw err;
    throw new BadRequestException('Enlace de gestión de cita inválido.');
  }
}

export function buildAppointmentManageUrl(clinicId: string, appointmentId: string): string {
  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5300').replace(/\/+$/, '');
  const token = signAppointmentActionToken({ clinicId, appointmentId });
  return `${frontendUrl}/?view=manage-booking&token=${encodeURIComponent(token)}`;
}
