import type { CheckoutState, CheckoutSummary, DeliveryZone, Product } from '@/types/store';
import { formatNaira } from './currency';

export const LUMA_WHATSAPP_NUMBER = '2348070864314';
export const LUMA_WHATSAPP_DISPLAY = '+234 807 086 4314';

export function sanitizeWhatsAppField(value: string, maxLen = 180): string {
  return value
    .replace(/[\r\n\t\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E]/g, ' ')
    .replace(/[*_~`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function encodeWhatsAppMessage(lines: string[]): string {
  const message = lines.filter(Boolean).join('\n').slice(0, 1800);
  return `https://wa.me/${LUMA_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function buildGeneralConciergeUrl(topic?: string): string {
  const cleanTopic = topic ? sanitizeWhatsAppField(topic, 120) : '';
  const prompt = cleanTopic
    ? `Hello Luma Stores, I'd like help with: ${cleanTopic}`
    : `Hello Luma Stores, I'm browsing your catalog and need help picking an inverter-friendly appliance.`;
  return encodeWhatsAppMessage([prompt]);
}

export function buildProductWhatsAppUrl(product: Product, zone?: DeliveryZone, lga?: string): string {
  const cleanLga = lga ? sanitizeWhatsAppField(lga, 60) : '';
  const locationText = zone
    ? `${cleanLga ? `${cleanLga}, ` : ''}${zone.label} (${zone.etaLabel})`
    : 'Lagos / Nigeria';
  return encodeWhatsAppMessage([
    `Hello Luma Stores,`,
    `I'm checking availability for: *${product.name}*`,
    `SKU: ${product.sku} | Price: ${formatNaira(product.priceNaira)}`,
    `Power Spec: ${product.runningWatts}W running / ${product.surgeWatts}W surge (Min ${product.minInverterKva}kVA inverter)`,
    `Delivery Location: ${locationText}`,
    `Please confirm current stock, warranty details, and earliest dispatch.`,
  ]);
}

export function buildCartWhatsAppUrl(
  state: CheckoutState,
  summary: CheckoutSummary,
  zone: DeliveryZone,
): string {
  const itemLines = state.items.map(
    (item, idx) =>
      `${idx + 1}. ${item.product.name} (${item.product.sku}) x${item.quantity} — ${formatNaira(
        item.product.priceNaira * item.quantity,
      )}`,
  );

  const cleanRef = sanitizeWhatsAppField(state.transferReference, 40);
  const paymentLabels: Record<CheckoutState['paymentMethod'], string> = {
    card_gateway: `${state.gatewayProvider === 'paystack' ? 'Paystack' : 'Flutterwave'} (Card / USSD)`,
    bank_transfer_nuban: `Instant Bank Transfer (Ref: ${cleanRef})`,
    bnpl: `Installments (${state.bnplProvider === 'credpal' ? 'CredPal' : 'Carbon Zero'} - ${state.bnplTenorMonths} mos)`,
    pay_on_delivery: 'Pay on Delivery (POS / Transfer on inspection)',
  };

  const paymentLabel = Object.hasOwn(paymentLabels, state.paymentMethod)
    ? paymentLabels[state.paymentMethod]
    : 'Card / Bank Transfer';

  const cleanLga = sanitizeWhatsAppField(state.selectedLga, 60);
  const cleanName = sanitizeWhatsAppField(state.customerName, 100);
  const cleanPhone = sanitizeWhatsAppField(state.customerPhone, 32);
  const cleanAddress = sanitizeWhatsAppField(state.deliveryAddress, 180);
  const cleanNote = sanitizeWhatsAppField(state.customerNote, 180);

  return encodeWhatsAppMessage([
    `Hello Luma Stores Orders Desk, I'd like to confirm this order:`,
    ``,
    ...itemLines,
    ``,
    `Subtotal: ${formatNaira(summary.subtotalNaira)}`,
    `Delivery (${zone.label}${cleanLga ? ` - ${cleanLga}` : ''}): ${
      summary.deliveryFeeNaira === 0 ? 'FREE' : formatNaira(summary.deliveryFeeNaira)
    }`,
    `*Total: ${formatNaira(summary.totalNaira)}*`,
    `Est. Power Load: ${summary.totalRunningWatts}W running (Rec. >=${summary.recommendedInverterKva}kVA inverter)`,
    `Preferred Payment: ${paymentLabel}`,
    cleanName ? `Name: ${cleanName}` : '',
    cleanPhone ? `Phone: ${cleanPhone}` : '',
    cleanAddress ? `Address: ${cleanAddress}` : '',
    cleanNote ? `Note: ${cleanNote}` : '',
  ]);
}
