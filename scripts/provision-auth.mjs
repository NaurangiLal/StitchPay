// Provisions Supabase Auth accounts for the seeded app users and links them via
// User.supabaseUserId. Idempotent: re-running reuses existing auth users by email.
//
// Run with:  node --env-file=.env scripts/provision-auth.mjs
import { PrismaClient } from '@prisma/client';
import { createClient } from '@supabase/supabase-js';

const DEMO_PASSWORD = 'stitchpay123';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const prisma = new PrismaClient();

async function main() {
  const appUsers = await prisma.user.findMany();

  // Existing auth users (so re-runs don't fail on duplicate emails).
  const { data: list, error: listErr } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listErr) throw listErr;
  const byEmail = new Map(list.users.map((u) => [u.email?.toLowerCase(), u]));

  for (const au of appUsers) {
    const email = au.email.toLowerCase();
    let authUser = byEmail.get(email);

    if (!authUser) {
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password: DEMO_PASSWORD,
        email_confirm: true,
        user_metadata: { name: au.name },
      });
      if (error) {
        console.error(`  ✗ create failed for ${email}: ${error.message}`);
        continue;
      }
      authUser = data.user;
      console.log(`  + created auth user ${email}`);
    } else {
      // Ensure the demo password is set on a pre-existing account.
      await admin.auth.admin.updateUserById(authUser.id, { password: DEMO_PASSWORD });
      console.log(`  = reused auth user ${email}`);
    }

    await prisma.user.update({
      where: { id: au.id },
      data: { supabaseUserId: authUser.id },
    });
    console.log(`  → linked ${email} (${au.role}) -> ${authUser.id.slice(0, 8)}…`);
  }

  console.log(`\nDone. ${appUsers.length} app users linked to Supabase Auth. Password: ${DEMO_PASSWORD}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
