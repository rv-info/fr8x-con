export interface SubscriptionCatalogItem {
  id: string;
  serviceType: 'subscription';
  title: string;
  basePriceINR: number;
  durationDays: number;
  description: string;
}

/** Browser-safe authoritative subscription rates used by billing and Profile. */
export const AUTHORITATIVE_SUBSCRIPTION_CATALOG: Record<string, SubscriptionCatalogItem> = {
  sub_trial: {
    id: 'sub_trial',
    serviceType: 'subscription',
    title: 'Trial Access (30 Days)',
    basePriceINR: 0,
    durationDays: 30,
    description: 'Complimentary trial access to FR8X freight platform',
  },
  sub_pro: {
    id: 'sub_pro',
    serviceType: 'subscription',
    title: 'Professional Plan',
    basePriceINR: 1500,
    durationDays: 30,
    description: 'B2B Trade Network, verified passport & priority RFQ access',
  },
  sub_premium: {
    id: 'sub_premium',
    serviceType: 'subscription',
    title: 'Premium Plan',
    basePriceINR: 3000,
    durationDays: 30,
    description: 'Unlimited rate intelligence, discounted bidding fees & dedicated support',
  },
  sub_enterprise: {
    id: 'sub_enterprise',
    serviceType: 'subscription',
    title: 'Enterprise Custom Plan',
    basePriceINR: 9999,
    durationDays: 30,
    description: 'Custom API access, multi-seat governance & sovereign SLA',
  },
};
