import { eq } from 'drizzle-orm';
import { hashPassword } from '@/lib/auth/session';
import { db } from './drizzle';
import { teamMembers, teams, users } from './schema';

async function seed() {
  const email = 'test@test.com';
  const passwordHash = await hashPassword('admin123');

  const existingUser = await db.query.users.findFirst({
    where: eq(users.email, email)
  });

  const user =
    existingUser ??
    (
      await db
        .insert(users)
        .values({
          email,
          passwordHash,
          role: 'owner'
        })
        .returning()
    )[0];

  const existingTeamMember = await db.query.teamMembers.findFirst({
    where: eq(teamMembers.userId, user.id),
    with: {
      team: true
    }
  });

  const team =
    existingTeamMember?.team ??
    (
      await db
        .insert(teams)
        .values({
          name: 'Test Team'
        })
        .returning()
    )[0];

  if (!existingTeamMember) {
    await db.insert(teamMembers).values({
      teamId: team.id,
      userId: user.id,
      role: 'owner'
    });
  }

  console.log('Development seed ready.');
  console.log('User: test@test.com');
  console.log('Password: admin123');
}

seed()
  .catch((error) => {
    console.error('Development seed failed:', error);
    process.exit(1);
  })
  .finally(() => {
    process.exit(0);
  });
