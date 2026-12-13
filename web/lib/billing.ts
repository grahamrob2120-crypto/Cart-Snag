export function availablePlans(env: Record<string,string | undefined>) {
  const enabled = env.CART_SNAG_CHECKOUT_ENABLED === 'true' && env.CART_SNAG_OFFERS_READY === 'true' &&
    env.PAYPAL_ENVIRONMENT === 'live' &&
    ['SUPABASE_URL','SUPABASE_ANON_KEY','G_BILLING_BRIDGE','G_PAYPAL_WEBHOOK_ID','CART_SNAG_OFFERS_READY',
     'PAYPAL_CLIENT_ID','PAYPAL_CLIENT_SECRET','PUBLIC_APP_ORIGIN'].every(key => env[key]?.trim());
  const configured = (id?: string) => enabled && Boolean(id?.trim());
  return {
    CA: configured(env.PAYPAL_PLAN_ID_CA),
    CAAnnual: configured(env.PAYPAL_PLAN_ID_CA_ANNUAL),
    US: configured(env.PAYPAL_PLAN_ID_US),
  };
}
