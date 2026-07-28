'use server';

// Public (pre-auth) Server Action for instant merchant signup.
// Creates a CONFIRMED Supabase auth user via the Admin API (no email step),
// then creates the Merchant + OWNER User linked by supabaseUserId in one
// transaction. If the DB step fails, the auth user is rolled back so we never
// leave an orphan account that the app would later bounce as "unlinked".

import { getAdminClient } from '@/lib/supabase/admin';
import { prisma } from '@/lib/db';

export type SignUpInput = {
  ownerName: string;
  email: string;
  password: string;
};

export async function signUpMerchant(input: SignUpInput): Promise<{ ok: true }> {
  const ownerName = input.ownerName?.trim();
  const email = input.email?.trim().toLowerCase();
  const password = input.password ?? '';

  // ── Validation ──
  if (!ownerName) throw new Error('Your name is required.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Please enter a valid email address.');
  if (password.length < 8) throw new Error('Password must be at least 8 characters.');

  if (!prisma) throw new Error('Signup is unavailable in demo mode (no database configured).');

  // Fail fast on a known-duplicate email (also enforced by unique constraints).
  const [dupMerchant, dupUser] = await Promise.all([
    prisma.merchant.findUnique({ where: { email } }),
    prisma.user.findUnique({ where: { email } }),
  ]);
  if (dupMerchant || dupUser) {
    throw new Error('An account with this email already exists. Try signing in instead.');
  }

  const admin = getAdminClient();

  // 1. Create the confirmed auth user.
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name: ownerName },
  });
  if (error || !data?.user) {
    const msg = error?.message || '';
    if (/already been registered|already exists/i.test(msg)) {
      throw new Error('An account with this email already exists. Try signing in instead.');
    }
    throw new Error('Could not create your account. Please try again.');
  }
  const authUserId = data.user.id;

  // 2. Create the app-side Merchant + OWNER User, linked to the auth user.
  // The merchant name is an internal placeholder (not shown in the UI) — the
  // owner names their actual store during onboarding, so we don't ask for a
  // business name up front.
  const firstName = ownerName.split(' ')[0];
  try {
    await prisma.$transaction(async (tx) => {
      const merchant = await tx.merchant.create({
        data: { name: `${firstName}'s Business`, email },
      });
      await tx.user.create({
        data: {
          name: ownerName,
          email,
          role: 'OWNER',
          merchantId: merchant.id,
          supabaseUserId: authUserId,
        },
      });
    });
  } catch (e) {
    // Roll back the auth user so it doesn't become an orphan.
    await admin.auth.admin.deleteUser(authUserId).catch(() => {});
    throw new Error('Could not complete signup. Please try again.');
  }

  return { ok: true };
}
