import { passkeyClient } from '@better-auth/passkey/client';
import { createAuthClient } from 'better-auth/client';

/** The browser side of Better Auth. Only the passkey ceremonies run from the browser. */
export const authClient = createAuthClient({ plugins: [passkeyClient()] });
