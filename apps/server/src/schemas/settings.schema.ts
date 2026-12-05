import { z } from 'zod';

/**
 * TAX & BILLING SETTINGS SCHEMA
 * Validates GST / tax and invoice template configuration
 */
export const updateTaxSettingsSchema = z.object({
  taxEnabled: z.boolean().optional(),
  taxRatePercent: z.number().min(0, 'Tax rate cannot be negative').max(100, 'Tax rate cannot exceed 100%').optional(),
  gstNumber: z.string().max(30, 'GST number too long').nullable().optional(),
  restaurantName: z.string().max(120, 'Restaurant name too long').nullable().optional(),
  invoiceFooter: z.string().max(500, 'Invoice footer too long').nullable().optional(),
});
