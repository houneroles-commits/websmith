import Stripe from 'stripe';
import { env } from '../config/env.js';
import { generateRandomToken } from '../utils/crypto.js';

const stripe = env.stripeSecretKey ? new Stripe(env.stripeSecretKey) : null;

export function isLiveStripe() {
  return Boolean(stripe);
}

/**
 * Creates a Stripe Connect Express onboarding link (or simulated onboarding in dev).
 */
export async function createConnectOnboarding({ developerId, email, country = 'US', existingAccountId }) {
  if (!stripe) {
    const accountId = existingAccountId || `acct_sim_${developerId.slice(0, 8)}`;
    return {
      mode: 'simulation',
      accountId,
      onboardingUrl: `${env.clientUrl}/developer/profile?stripe_onboarding=success&acct=${accountId}`,
      completedImmediately: true,
    };
  }

  let accountId = existingAccountId;
  if (!accountId) {
    const account = await stripe.accounts.create({
      type: 'express',
      email,
      country,
      capabilities: {
        transfers: { requested: true },
      },
    });
    accountId = account.id;
  }

  const accountLink = await stripe.accountLinks.create({
    account: accountId,
    refresh_url: `${env.clientUrl}/developer/profile?stripe_onboarding=refresh`,
    return_url: `${env.clientUrl}/developer/profile?stripe_onboarding=success`,
    type: 'account_onboarding',
  });

  return {
    mode: 'live',
    accountId,
    onboardingUrl: accountLink.url,
    completedImmediately: false,
  };
}

/**
 * Charges the client and holds funds in platform escrow (not transferred until approval).
 */
export async function createEscrowPaymentIntent({
  amountCents,
  currency = 'USD',
  metadata = {},
}) {
  if (!stripe) {
    return {
      mode: 'simulation',
      paymentIntentId: `pi_sim_${generateRandomToken(10)}`,
      status: 'succeeded',
      clientSecret: `pi_sim_secret_${generateRandomToken(8)}`,
    };
  }

  const intent = await stripe.paymentIntents.create({
    amount: amountCents,
    currency: currency.toLowerCase(),
    capture_method: 'automatic',
    metadata,
  });

  return {
    mode: 'live',
    paymentIntentId: intent.id,
    status: intent.status,
    clientSecret: intent.client_secret,
  };
}

/**
 * Releases funds from platform escrow to the developer's connected Stripe account.
 */
export async function transferToDeveloper({
  amountCents,
  currency = 'USD',
  destinationAccountId,
  metadata = {},
}) {
  if (!stripe || !destinationAccountId || destinationAccountId.startsWith('acct_sim_')) {
    return {
      mode: 'simulation',
      transferId: `tr_sim_${generateRandomToken(10)}`,
      status: 'paid',
    };
  }

  const transfer = await stripe.transfers.create({
    amount: amountCents,
    currency: currency.toLowerCase(),
    destination: destinationAccountId,
    metadata,
  });

  return {
    mode: 'live',
    transferId: transfer.id,
    status: 'paid',
  };
}

/**
 * Refunds an escrow payment to the client.
 */
export async function refundEscrowPayment({ paymentIntentId, amountCents }) {
  if (!stripe || !paymentIntentId || paymentIntentId.startsWith('pi_sim_')) {
    return {
      mode: 'simulation',
      refundId: `re_sim_${generateRandomToken(10)}`,
      status: 'succeeded',
    };
  }

  const refund = await stripe.refunds.create({
    payment_intent: paymentIntentId,
    amount: amountCents,
  });

  return {
    mode: 'live',
    refundId: refund.id,
    status: refund.status,
  };
}

export function constructWebhookEvent(rawBody, signature) {
  if (!stripe || !env.stripeWebhookSecret) {
    return JSON.parse(rawBody.toString('utf8'));
  }
  return stripe.webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);
}
