import * as schema from '$lib/server/db/schema';
import { db } from '$lib/server/db';
import type { PageServerLoad } from './$types';
import { staff as staffTable } from '$lib/server/db/auth.schema';
import { eq } from 'drizzle-orm';
import { isString } from '#lib/utils.ts';
import { error, fail, type Actions } from '@sveltejs/kit';
import { roles, type Role } from '#lib/types.ts';
import { createLog } from '#lib/server-utils.ts';

export const load: PageServerLoad = async ({ locals, params }) => {
	const staffUser = locals.user;
	// Ensure only valid users can access this page.
	if (!staffUser) throw error(401, 'You must be signed in to view this page');

	// Ensure only authorised users can access this page, through a blacklist.
	if (!staffUser.role || staffUser.role === 'supporter') {
		throw error(403, 'Only owners and admins can access the Staff page');
	}

	const staffId = String(params.UUID);

	// Checks if staff id is valid
	if (!isString(staffId)) {
		throw error(400, 'Invalid user ID');
	}

	// Fetch the user matching the route id
	const staffRows = await db.select().from(staffTable).where(eq(staffTable.id, staffId)).limit(1);

	// Check if staff exists
	if (staffRows.length === 0) {
		throw error(404, 'Staff not found');
	}

	// Ensure the user accessing the data, has valid permissions to view this users data.
	// Comparing groups
	if (staffUser)
		if (staffUser.group !== 'INNOVAID' && staffRows[0].group !== staffUser.group) {
			throw error(404, 'Staff not found');
		}
	// Comparing authority
	if (
		(staffUser.role === 'admin' && staffRows[0].role === 'owner') ||
		(staffUser.role === 'admin' && staffRows[0].role === 'admin')
	) {
		throw error(404, 'Staff not found');
	}

	const groups =
		staffUser.role === 'owner' ? await locals.db.select().from(schema.group) : [staffUser.group];

	return {
		staff: staffRows[0],
		groups,
		staffUser
	};
};

export const actions: Actions = {
	default: async ({ request, params, locals }) => {
		const staff = locals.user;
		if (!staff) return;
		const staffId = String(params.UUID);
		const formData = await request.formData();

		const name = String(formData.get('name') ?? '').trim();
		const role = String(formData.get('role') ?? '').trim() as Role;
		const group = String(formData.get('group') ?? '').trim();

		const staffRows = await locals.db
			.select()
			.from(staffTable)
			.where(eq(staffTable.id, staffId))
			.limit(1);

		if (staffRows.length === 0) {
			throw error(404, 'Staff not found');
		}

		if (!(name.trim() && /^[A-Za-zÀ-ÖØ-öø-ÿ '-]+$/.test(name))) {
			return fail(400, { error: 'Please enter a valid name' });
		}

		if (!role || !roles.includes(role)) {
			return fail(400, { error: 'Please enter a valid role' });
		}

		if (!group) {
			return fail(400, { error: 'Please enter a valid group' });
		}

		await locals.db.transaction(async (tx) => {
			await tx
				.update(staffTable)
				.set({
					name,
					role: role as Role,
					group
				})
				.where(eq(staffTable.id, staffId));
		});

		await createLog(locals.db, staff.id, staff.group, 'update_staff');

		return { success: true };
	}
};
