import type { PageServerLoad } from './$types';
import * as schema from '$lib/server/db/schema';
import { endUser as userTable, subscription } from '$lib/server/db/schema';
import { error, fail, redirect, type Actions } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { asc, eq } from 'drizzle-orm';
import { createLog } from '#lib/server-utils.ts';

const MAX_USER_ID = 2_147_483_647;

export const load: PageServerLoad = async ({ locals, params }) => {
	const userId = Number(params.id);

	if (!Number.isSafeInteger(userId) || userId <= 0 || userId > MAX_USER_ID) {
		throw error(400, 'Invalid End User ID');
	}
	// Fetch the user matching the route id
	const [user] = await locals.db.select().from(userTable).where(eq(userTable.id, userId));

	if (!user) {
		error(404, 'endUser not found');
	}
	// Fetch all subscriptions linked to the user
	const subscriptions = await locals.db
		.select()
		.from(subscription)
		.where(eq(subscription.endUserId, userId));

	//Query all unique `group` names from the 'staff' table
	const staffGroups = await locals.db
		.selectDistinct({ value: schema.staff.group })
		.from(schema.staff)
		.orderBy(asc(schema.staff.group));

	//Map the `{ value: string }` query rows into a flat `string[]` array
	// and filter out any empty values before passing to the Svelte page.
	const distributors = staffGroups
		.map((row) => row.value)
		.filter((val): val is string => Boolean(val));

	return {
		user,
		subscriptions,
		distributors
	};
};

export const actions: Actions = {
	default: async ({ request, params, locals }) => {
		const staff = locals.user;
		if (!locals.session || !staff) return fail(403, { message: 'Unauthorized' });
		const currentId = Number(params.id);
		if (!Number.isSafeInteger(currentId) || currentId <= 0 || currentId > MAX_USER_ID) {
			return fail(400, { error: 'Invalid End User ID' });
		}
		const formData = await request.formData();

		const rawId = String(formData.get('userId') ?? '').trim();
		const managedBy = String(formData.get('managedBy') ?? '').trim();
		const newId = rawId === '' ? currentId : Number(rawId);

		if (
			(rawId !== '' && !/^\d+$/.test(rawId)) ||
			!Number.isSafeInteger(newId) ||
			newId <= 0 ||
			newId > MAX_USER_ID
		) {
			return fail(400, { error: 'Please enter a valid User ID' });
		}

		if (newId !== currentId) {
			const [existing] = await locals.db
				.select({ id: userTable.id })
				.from(userTable)
				.where(eq(userTable.id, newId));
			if (existing) {
				return fail(400, { error: 'This User ID is already in use' });
			}

			await locals.db.transaction(async (tx) => {
				await tx.update(userTable).set({ id: newId, managedBy }).where(eq(userTable.id, currentId));
			});

			await createLog(locals.db, staff.id, staff.group, 'update_endUser');

			redirect(
				303,
				resolve('/(protected)/[[demo=demo]]/users/[id]', {
					demo: params.demo,
					id: String(newId)
				})
			);
		}
		await locals.db.update(userTable).set({ managedBy }).where(eq(userTable.id, currentId));
		return { succes: true };
	}
};
