import { db } from '$lib/server/db';
import type { PageServerLoad } from './$types';
import { staff as staffTable } from '$lib/server/db/auth.schema';
import { error } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { isString } from '#lib/utils.ts';
import * as schema from '$lib/server/db/schema';
import { fail } from '@sveltejs/kit';
import { stringCheck, stringCheckTrim } from '#lib/utils.ts';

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
		error(404, 'Staff not found');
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
	if (staffUser.role === 'owner') {
		const groups = await db.select().from(schema.group);
		return {
			staff: staffRows[0],
			groups
		};
	} else {
		return {
			staff: staffRows[0]
		};
	}
};

export const actions = {
	delete: async ({ request, locals }) => {
		// Get the logged in user the same way as in your load function
		if (!locals.user) {
			return fail(401, {
				errors: { general: 'You must be signed in to access this resource.' }
			});
		}

		if (locals.user.role !== 'owner' && locals.user.role !== 'admin') {
			return fail(403, {
				errors: { general: 'You do not have permission to edit a staff member.' }
			});
		}
	},
	update: async ({ request, params, locals }) => {
		// Get the logged in user the same way as in your load function
		if (!locals.user) {
			return fail(401, {
				errors: { general: 'You must be signed in to access this resource.' }
			});
		}

		if (locals.user.role !== 'owner' && locals.user.role !== 'admin') {
			return fail(403, {
				errors: { general: 'You do not have permission to edit a staff member.' }
			});
		}

		const formData = await request.formData();
		const errors: Record<string, string> = {};

		const newName = stringCheckTrim(formData.get('changeStaffName'));
		const newEmail = stringCheckTrim(formData.get('changeStaffEmail'));
		const newDistributor = stringCheckTrim(formData.get('changeStaffDistributor'));
		const newRole = stringCheckTrim(formData.get('changeStaffRole'));
		const password = stringCheckTrim(formData.get(''));

		console.log(newName);
		console.log(newEmail);
		console.log(newDistributor);

		if (locals.user.role && !['admin', 'supporter'].includes(locals.user.role)) {
			return fail(400, { message: 'Invalid role' });
		}
	}

	//Access locals.db to update staff password.
	/*
		// Only include the fields that were filled in
		const changes: Record<string, string> = {};
		if (name) changes.name = name;
		if (email) changes.email = email;
		if (role) changes.role = role;

		if (Object.keys(changes).length === 0) {
			return fail(400, { message: 'Nothing to change' });
		}

		return { success: true };
	}
		*/
};
