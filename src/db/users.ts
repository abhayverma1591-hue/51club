import { pgDb } from './index.ts';
import { users } from './schema.ts';

export interface FirebaseUserProfile {
  uid: string;
  email: string;
  name?: string | null;
  picture?: string | null;
}

export async function getOrCreateUser(profile: FirebaseUserProfile) {
  try {
    const [user] = await pgDb
      .insert(users)
      .values({
        id: profile.uid,
        email: profile.email,
        name: profile.name ?? null,
        picture: profile.picture ?? null,
      })
      .onConflictDoUpdate({
        target: users.id,
        set: {
          email: profile.email,
          name: profile.name ?? null,
          picture: profile.picture ?? null,
          updatedAt: new Date(),
        },
      })
      .returning();

    return user;
  } catch (err) {
    console.error('Database error upserting user:', err);
    throw new Error('Failed to save user profile');
  }
}
