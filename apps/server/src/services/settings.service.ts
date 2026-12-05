import { desc, eq } from 'drizzle-orm';
import { db } from '../db';
import { auditLogs } from '../models';

export interface TaxSettings {
  taxEnabled: boolean;
  taxRatePercent: number;
  gstNumber: string | null;
  restaurantName: string | null;
  invoiceFooter: string | null;
  updatedAt: string | null;
}

const DEFAULT_TAX_SETTINGS: TaxSettings = {
  taxEnabled: true,
  taxRatePercent: 5,
  gstNumber: null,
  restaurantName: null,
  invoiceFooter: 'Thank you for dining with us!',
  updatedAt: null,
};

let cachedSettings: TaxSettings | null = null;

export const SettingsService = {
  async getTaxSettings(): Promise<TaxSettings> {
    if (cachedSettings) return cachedSettings;

    const latest = await db.query.auditLogs.findFirst({
      where: eq(auditLogs.action, 'tax_settings_updated'),
      orderBy: desc(auditLogs.createdAt),
    });

    if (latest?.metadata && typeof latest.metadata === 'object') {
      const meta = latest.metadata as Partial<TaxSettings>;
      cachedSettings = {
        taxEnabled: meta.taxEnabled ?? DEFAULT_TAX_SETTINGS.taxEnabled,
        taxRatePercent: meta.taxRatePercent ?? DEFAULT_TAX_SETTINGS.taxRatePercent,
        gstNumber: meta.gstNumber ?? DEFAULT_TAX_SETTINGS.gstNumber,
        restaurantName: meta.restaurantName ?? DEFAULT_TAX_SETTINGS.restaurantName,
        invoiceFooter: meta.invoiceFooter ?? DEFAULT_TAX_SETTINGS.invoiceFooter,
        updatedAt: latest.createdAt.toISOString(),
      };
      return cachedSettings;
    }

    cachedSettings = { ...DEFAULT_TAX_SETTINGS };
    return cachedSettings;
  },

  async updateTaxSettings(
    input: Partial<Omit<TaxSettings, 'updatedAt'>>,
    requestingUserId: string,
    ipAddress?: string,
  ): Promise<TaxSettings> {
    const current = await SettingsService.getTaxSettings();
    const next: TaxSettings = {
      taxEnabled: input.taxEnabled ?? current.taxEnabled,
      taxRatePercent: input.taxRatePercent ?? current.taxRatePercent,
      gstNumber: input.gstNumber !== undefined ? input.gstNumber : current.gstNumber,
      restaurantName:
        input.restaurantName !== undefined ? input.restaurantName : current.restaurantName,
      invoiceFooter:
        input.invoiceFooter !== undefined ? input.invoiceFooter : current.invoiceFooter,
      updatedAt: new Date().toISOString(),
    };

    await db.insert(auditLogs).values({
      userId: requestingUserId,
      action: 'tax_settings_updated',
      resourceType: 'settings',
      metadata: {
        taxEnabled: next.taxEnabled,
        taxRatePercent: next.taxRatePercent,
        gstNumber: next.gstNumber,
        restaurantName: next.restaurantName,
        invoiceFooter: next.invoiceFooter,
      },
      ipAddress: ipAddress ?? null,
    });

    cachedSettings = next;
    return next;
  },

  calculateTaxPaise(taxablePaise: number, settings: TaxSettings): number {
    if (!settings.taxEnabled || settings.taxRatePercent <= 0 || taxablePaise <= 0) {
      return 0;
    }
    return Math.round((taxablePaise * settings.taxRatePercent) / 100);
  },
};
