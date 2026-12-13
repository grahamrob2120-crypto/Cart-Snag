export function availablePlans(env: Record<string,string | undefined>) {
  const enabled = env.CART_SNAG_CHECKOUT_ENABLED === 'true' &&
    env.PAYPAL_ENVIRONMENT === 'live' &&
    ['SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY',
     'PAYPAL_CLIENT_ID','PAYPAL_CLIENT_SECRET','PUBLIC_APP_ORIGIN'].every(key => env[key]?.trim());
  const configured = (id?: string) => enabled && Boolean(id?.trim());
  return {
    CA: configured(env.PAYPAL_PLAN_ID_CA),
    CAAnnual: configured(env.PAYPAL_PLAN_ID_CA_ANNUAL),
    US: configured(env.PAYPAL_PLAN_ID_US),
  };
}
