// Ensures a Supabase auth user has a matching app-side Merchant + User.
//
// Runs server-side after an OAuth sign-in (in /auth/callback). A first-time
// Google/Apple user has an auth.users row but no app account, so without this
// the layout would bounce them as "unlinked". Resolution order:
//   1. Already linked (supabaseUserId match) → nothing to do.
//   2. Email matches an existing app user → LINK this auth id to it (so a
//      password-based merchant can also sign in with Google — account linking).
//   3. Brand new → create a Merchant + OWNER User from the OAuth profile. They
//      then land in onboarding (no store yet) like any other new signup.

import { prisma } from '@/lib/db';

type AuthUserLike = {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, any> | null;
};

function deriveName(user: AuthUserLike): string {
  const meta = user.user_metadata || {};
  const raw =
    meta.full_name ||
    meta.name ||
    (user.email ? user.email.split('@')[0] : '') ||
    'Owner';
  return String(raw).trim().slice(0, 100) || 'Owner';
}

export async function ensureAppUser(user: AuthUserLike): Promise<void> {
  if (!prisma) return; // demo mode — nothing to link
  const email = (user.email || '').toLowerCase();

  // 1. Already linked.
  const linked = await prisma.user.findUnique({ where: { supabaseUserId: user.id } });
  if (linked) return;

  // 2. Existing app user with this email → link the auth id to it.
  if (email) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      await prisma.user.update({
        where: { id: existing.id },
        data: { supabaseUserId: user.id },
      });
      return;
    }
  }

  // 3. Brand-new OAuth user → create Merchant + OWNER User.
  const name = deriveName(user);
  // OAuth doesn't collect a business name; use a sensible default the owner can
  // change later. Email is required + unique on both models, so fall back to a
  // stable placeholder when a provider omits it (e.g. Apple private relay).
  const safeEmail = email || `${user.id}@oauth.stitchpay.local`;
  const firstName = name.split(' ')[0];

  await prisma.$transaction(async (tx) => {
    const merchant = await tx.merchant.create({
      data: { name: `${firstName}'s Business`, email: safeEmail },
    });
    await tx.user.create({
      data: {
        name,
        email: safeEmail,
        role: 'OWNER',
        merchantId: merchant.id,
        supabaseUserId: user.id,
      },
    });
  });
}
