'use client';
import {useEffect, useState} from 'react';
import {getAuthClient} from '../../../lib/auth-client';

type State = 'checking' | 'pending' | 'active' | 'signin' | 'inactive' | 'error';
export default function MembershipReturn() {
  const [state, setState] = useState<State>('checking');
  const [attempt, retry] = useState(0);
  const [automatic, setAutomatic] = useState(true);
  const [until, setUntil] = useState('');
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let checks = 0;
    setState('checking'); setAutomatic(true); setUntil('');
    async function check() {
      try {
        const {client} = await getAuthClient();
        const {data: identity, error: identityError} = await client.auth.getUser();
        if (stopped) return;
        if (identityError || !identity.user) { setState('signin'); setAutomatic(false); return; }
        let query = client.from('cart_snag_subscriptions')
          .select('status,current_period_end')
          .eq('user_id', identity.user.id).eq('environment', 'live');
        const subscription = new URLSearchParams(window.location.search).get('subscription_id');
        if (subscription) {
          if (!/^I-[A-Z0-9]+$/.test(subscription)) { setState('error'); setAutomatic(false); return; }
          query = query.eq('paypal_subscription_id', subscription);
        }
        const {data, error} = await query.maybeSingle();
        if (stopped) return;
        if (error) throw error;
        if (data?.status === 'active' && typeof data.current_period_end === 'string' && Date.parse(data.current_period_end) > Date.now()) {
          setUntil(data.current_period_end); setState('active'); setAutomatic(false); return;
        }
        if (data && data.status !== 'pending') { setState('inactive'); setAutomatic(false); return; }
        setState('pending');
        checks++;
        if (checks < 24) timer = setTimeout(() => void check(), 5000);
        else setAutomatic(false);
      } catch {
        if (!stopped) { setState('error'); setAutomatic(false); }
      }
    }
    void check();
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, [attempt]);
  const messages: Record<State, string> = {
    checking: 'Checking your account for a confirmed payment…',
    pending: 'Your membership is awaiting payment confirmation. Do not pay again. This page checks for activation automatically for up to two minutes.',
    active: 'Payment verified. Your Cart Snag membership is active.',
    signin: 'Sign in with the account you used at checkout, then return here to check your membership. Do not start another payment.',
    inactive: 'This membership is not currently active. Check your PayPal payment status before making another purchase.',
    error: 'We could not confirm your membership right now. No additional payment was started. Check again before paying.'
  };
  return <main className="mx-auto max-w-xl p-8">
    <h1 className="text-3xl font-bold">{state === 'active' ? 'Your membership is ready' : 'Membership payment status'}</h1>
    <p role="status" aria-live="polite" className="mt-4">{messages[state]}</p>
    {state === 'active' && <p className="mt-3">Current paid period ends {new Date(until).toLocaleString()}.</p>}
    {!automatic && state !== 'active' && <button className="mt-5 rounded-lg bg-blue-900 px-5 py-3 font-bold text-white" onClick={() => retry(value => value + 1)}>Check again</button>}
    <a className="mt-6 block underline" href={state === 'active' ? '/#verified-offers' : '/#membership-signin'}>{state === 'active' ? 'Start shopping' : 'Return to your account'}</a>
  </main>;
}
