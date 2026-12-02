import { createAuthClient } from 'better-auth/svelte';
import { inferAdditionalFields } from 'better-auth/client/plugins';
import type { auth } from './server/auth';
import { adminClient } from 'better-auth/client/plugins';
import { ac, owner, admin, supporter } from './permissions';

export const authClient = createAuthClient({
	plugins: [
		adminClient({ ac, roles: { owner, admin, supporter } }),
		inferAdditionalFields<typeof auth>()
	]
});
