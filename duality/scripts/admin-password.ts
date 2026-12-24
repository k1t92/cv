// npm run admin:password -- you@example.com "new password of 12+ characters"
import "./env";
import { eq } from "drizzle-orm";
import { adminSessions, adminUsers, db } from "../src/db";
import { hashPassword } from "../src/lib/crypto";

const [email, password] = process.argv.slice(2);
if (!email || !password || password.length < 12) {
  console.error('Usage: npm run admin:password -- you@example.com "at least 12 characters"');
  process.exit(1);
}
const passwordHash = await hashPassword(password);
const [user] = await db.insert(adminUsers).values({ email: email.toLowerCase(), passwordHash })
  .onConflictDoUpdate({ target: adminUsers.email, set: { passwordHash } }).returning();
await db.delete(adminSessions).where(eq(adminSessions.userId, user.id));
console.log(`✓ Password set for ${user.email}; all sessions signed out`);
process.exit(0);
