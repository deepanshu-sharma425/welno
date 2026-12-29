import { expo } from '@better-auth/expo';
import { betterAuth, type BetterAuthOptions } from 'better-auth';
import { runTask } from 'expo-server';
import { db } from './db.ts';
import { canMail, sendResetLink } from './mail.ts';
import { neonDialect } from './neon-dialect.ts';

const databaseUrl = process.env.DATABASE_URL;
const secret = process.env.BETTER_AUTH_SECRET;
const googleId = process.env.GOOGLE_CLIENT_ID;
const googleSecret = process.env.GOOGLE_CLIENT_SECRET;
if (!databaseUrl || !secret) throw new Error('DATABASE_URL and BETTER_AUTH_SECRET must be set');
const development = process.env.NODE_ENV === 'development';

export const authOptions = {
  appName: 'Welno',
  database: { dialect: neonDialect(databaseUrl), type: 'postgres' },
  secret,
  // Without a public address, use whichever one the request came in on. Fine locally; set it when deployed.
  baseURL: process.env.BETTER_AUTH_URL || undefined,
  trustedOrigins: ['fitnessapp://', ...(development ? ['exp://', 'exp://**'] : [])],
  emailAndPassword: {
    enabled: true, minPasswordLength: 8, revokeSessionsOnPasswordReset: true,
    // Links to our own page. The address comes from the server's settings, never from what the browser sent.
    ...(canMail && { sendResetPassword: ({ user, url, token }: { user: { email: string }; url: string; token: string }) => Promise.all([
      sendResetLink(user.email, new URL(`/reset?token=${token}`, url).href), db()`delete from verification where "expiresAt" < now()`,
    ]).then(() => {}) }),
  },
  socialProviders: googleId && googleSecret
    ? { google: { clientId: googleId, clientSecret: googleSecret, prompt: 'select_account' } }
    : {},
  account: {
    // Emails aren't verified, so someone could sign up with an address they don't own.
    // Never attach a Google login to such an account by itself. Its owner can connect Google in Settings.
    accountLinking: { disableImplicitLinking: true },
    // The database can be half the world away from the person logging in, so a Google login visits it as little as possible:
    // the attempt travels in an encrypted cookie, and Google's own tokens, which are never used, aren't saved again.
    storeStateStrategy: 'cookie',
    updateAccountOnSignIn: false,
  },
  // Expo's free hosting stops a request after 10 calls to the database, and setting a new password came to 13.
  // So its code, which can't be guessed, isn't counted above, and old codes are cleared when a new one is asked for.
  verification: { disableCleanup: true },
  // Anything that goes wrong with Google is explained on the login screen.
  onAPIError: { errorURL: '/account?failed=google' },
  session: { cookieCache: { enabled: true, maxAge: 300 } },
  // Slows down guessing passwords and mass sign-ups. There is nothing to guess in the others, so they don't wait for the count.
  rateLimit: {
    enabled: true, storage: 'database',
    customRules: {
      '/sign-in/social': false, '/callback/*': false, '/get-session': false, '/reset-password': false,
      // Each one sends an email.
      '/request-password-reset': { window: 900, max: 3 },
    },
  },
  advanced: {
    ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
    // npm run db:migrate keeps the tables right. Checking them again at every cold start added seconds to it.
    database: { joins: true, validateSchema: false },
    backgroundTasks: { handler: (task) => runTask(() => task) },
  },
  plugins: [expo()],
} satisfies BetterAuthOptions;

export const auth = betterAuth(authOptions);
