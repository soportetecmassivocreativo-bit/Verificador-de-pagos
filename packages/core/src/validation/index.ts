import { z } from 'zod';
import { isValidBankCode } from '../formatters/bank-codes.js';
import { normalizeVenezuelanPhone } from '../formatters/phone.js';
import { normalizeVenezuelanDocument } from '../formatters/document.js';
import { extractMobilePaymentReference, extractTransferReference } from '../formatters/reference.js';

export const VerifyMobilePaymentSchema = z.object({
  referenceLast4: z
    .string()
    .min(4, 'La referencia debe contener al menos 4 dígitos')
    .transform((val) => extractMobilePaymentReference(val)),
  fullReference: z.string().optional(),
  originBankCode: z
    .string()
    .length(4, 'El código de banco debe tener exactamente 4 dígitos')
    .refine((val) => isValidBankCode(val), {
      message: 'Código de banco emisor no reconocido en Venezuela'
    }),
  amount: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, 'El monto debe ser un número decimal válido (ej. 150.50)'),
  payerPhone: z
    .string()
    .min(10, 'Número de teléfono demasiado corto')
    .transform((val) => normalizeVenezuelanPhone(val)),
  paymentDate: z.coerce.date(),
  toleranceAmount: z.string().optional().default('0.00'),
  timeWindowMinutes: z.number().int().positive().optional().default(1440)
});

export const VerifyTransferSchema = z.object({
  referenceLast6: z
    .string()
    .min(6, 'La referencia debe contener al menos 6 dígitos')
    .transform((val) => extractTransferReference(val)),
  fullReference: z.string().optional(),
  originBankCode: z
    .string()
    .length(4, 'El código de banco debe tener exactamente 4 dígitos')
    .refine((val) => isValidBankCode(val), {
      message: 'Código de banco emisor no reconocido en Venezuela'
    }),
  amount: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, 'El monto debe ser un número decimal válido (ej. 150.50)'),
  payerDocument: z
    .string()
    .min(5, 'Documento de identidad demasiado corto')
    .transform((val) => normalizeVenezuelanDocument(val).formatted),
  paymentDate: z.coerce.date(),
  toleranceAmount: z.string().optional().default('0.00'),
  timeWindowMinutes: z.number().int().positive().optional().default(1440)
});

export const CreatePaymentOrderSchema = z.object({
  externalId: z.string().min(1, 'El identificador externo es obligatorio'),
  amount: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, 'El monto debe ser un decimal válido con máximo 2 decimales'),
  currency: z.string().default('VES'),
  bankAccountId: z.string().uuid().optional(),
  expectedOriginBank: z.string().length(4).optional(),
  expectedPayerPhone: z
    .string()
    .optional()
    .transform((val) => (val ? normalizeVenezuelanPhone(val) : undefined)),
  expectedPayerDocument: z
    .string()
    .optional()
    .transform((val) => (val ? normalizeVenezuelanDocument(val).formatted : undefined)),
  expectedReference: z.string().optional(),
  amountTolerance: z.string().optional().default('0.00'),
  timeWindowMinutes: z.number().int().positive().optional().default(1440),
  expiresInMinutes: z.number().int().positive().optional().default(60),
  metadata: z.record(z.unknown()).optional()
});

export const C2PChargeSchema = z.object({
  originBankCode: z.string().length(4),
  payerPhone: z.string().transform((val) => normalizeVenezuelanPhone(val)),
  payerDocument: z.string().transform((val) => normalizeVenezuelanDocument(val).formatted),
  otp: z.string().min(6).max(8),
  amount: z.string().regex(/^\d+(\.\d{1,2})?$/),
  concept: z.string().optional()
});
