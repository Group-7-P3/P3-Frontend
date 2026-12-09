import * as schema from '$lib/server/db/schema';
import { and, asc, count, desc, eq, getTableColumns, ilike, or, sql, gte, lte } from 'drizzle-orm';
import { error, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { dayBound } from '#lib/utils.ts';
import { createLog } from '#lib/server-utils.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
	const staff = locals.user;
	if (!staff) throw error(401, 'You must be signed in to view users');

	const params = url.searchParams;
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
	const pageSize = Math.max(1, Number(url.searchParams.get('size')) || 10);
	const filter = url.searchParams.get('filter') ?? '';
	const sortParam = url.searchParams.get('sort');
	const showArchived = url.searchParams.get('showArchived') === 'true';
	const sort = sortParam && sortParam !== 'none' ? sortParam : '';
	const direction: 'asc' | 'desc' = url.searchParams.get('direction') === 'desc' ? 'desc' : 'asc';

	const subscriptionCount = sql<number>`(
		SELECT count(*)::int
		FROM ${schema.subscription}
		WHERE ${schema.subscription.endUserId} = ${schema.endUser.id}
	)`;

	const conditions = [];
	if (staff.group !== 'INNOVAID') conditions.push(eq(schema.endUser.managedBy, staff.group));

	const groups = await locals.db.select().from(schema.group);

	// Text search
	const searchFilter = filter.trim();
	if (searchFilter) {
		const pattern = `%${searchFilter}%`;
		conditions.push(
			or(
				ilike(sql`${schema.endUser.id}::text`, pattern),
				ilike(schema.endUser.managedBy, pattern),
				// ilike(sql`${schema.user.createdAt}::text`, pattern),
				// ilike(sql`${schema.user.updatedAt}::text`, pattern),
				ilike(sql`${subscriptionCount}::text`, pattern)
			)
		);
	}

	// Static filters
	const managedByFilter = groups.find((g) => g.name === params.get('managedBy'));
	if (managedByFilter) conditions.push(eq(schema.endUser.managedBy, managedByFilter.name));

	const statusFilter = params.get('status');
	if (statusFilter === 'archived') {
		conditions.push(eq(schema.endUser.archived, true));
	} else if (statusFilter === 'active') {
		conditions.push(eq(schema.endUser.archived, false));
	} else if (!showArchived) {
		conditions.push(eq(schema.endUser.archived, false));
	}

	for (const [column, key] of [
		[schema.endUser.createdAt, 'createdAt'],
		[schema.endUser.updatedAt, 'updatedAt']
	] as const) {
		const from = dayBound(params.get(`${key}From`), false);
		const to = dayBound(params.get(`${key}To`), true);
		if (from) conditions.push(gte(column, from));
		if (to) conditions.push(lte(column, to));
	}

	const where = conditions.length ? and(...conditions) : undefined;

	const sortColumn =
		(
			{
				endUserId: schema.endUser.id,
				status: sql<string>`CASE WHEN ${schema.endUser.archived} THEN 'Archived' ELSE 'Active' END`,
				managedBy: schema.endUser.managedBy,
				createdAt: schema.endUser.createdAt,
				updatedAt: schema.endUser.updatedAt,
				subscriptions: subscriptionCount
			} as const
		)[sort as 'endUserId' | 'status' | 'managedBy' | 'createdAt' | 'updatedAt' | 'subscriptions'] ??
		schema.endUser.id;

	const orderBy = direction === 'desc' ? desc(sortColumn) : asc(sortColumn);

	const endUsers = await locals.db
		.select({
			...getTableColumns(schema.endUser),
			subscriptions: subscriptionCount
		})
		.from(schema.endUser)
		.where(where)
		.orderBy(orderBy)
		.limit(pageSize)
		.offset((page - 1) * pageSize);
	const [{ total }] = await locals.db.select({ total: count() }).from(schema.endUser).where(where);

	// Get distributor from the actual staff groups that exist
	const staffGroups = await locals.db
		.selectDistinct({ value: schema.staff.group })
		.from(schema.staff)
		.orderBy(asc(schema.staff.group));

	const distributors = staffGroups
		.map((row) => row.value)
		.filter((val): val is string => Boolean(val));

	return {
		endUsers,
		total,
		page,
		pageSize,
		filter,
		sort,
		direction,
		groups,
		distributors,
		staff
	};
};

export const actions: Actions = {
	createUser: async ({ request, locals }) => {
		const staff = locals.user;
		if (!staff || (staff.role !== 'owner' && staff.role !== 'admin'))
			return fail(403, { message: 'You do not have permission to create users.' });

		const formData = await request.formData();
		const rawId = String(formData.get('id') ?? '').trim();
		const requestedDistributor = String(formData.get('managedBy') ?? '').trim();

		// Administrator are forced to their own group and owners can pick any group
		const managedBy = staff.role === 'admin' ? staff.group : requestedDistributor;

		if (!managedBy) {
			return fail(400, { message: 'Please select a distributor group.' });
		}

		// Verify the group actually exists in schema.group
		const [validStaffGroup] = await locals.db
			.select({ group: schema.staff.group })
			.from(schema.staff)
			.where(eq(schema.staff.group, managedBy));

		if (!validStaffGroup) {
			return fail(400, { message: `Distributor group "${managedBy}" does not exist.` });
		}

		await locals.db
			.insert(schema.group)
			.values({ name: validStaffGroup.group })
			.onConflictDoNothing();

		// Validate optional custom User ID and insert
		if (rawId) {
			if (!/^\d+$/.test(rawId) || Number(rawId) <= 0) {
				return fail(400, { message: 'User ID must be a positive number.' });
			}

			const numericId = Number(rawId);
			const existing = await locals.db
				.select({ id: schema.endUser.id })
				.from(schema.endUser)
				.where(eq(schema.endUser.id, numericId));

			if (existing.length > 0) {
				return fail(400, { message: `End User ID ${numericId} already exists.` });
			}

			await locals.db.insert(schema.endUser).values({
				id: numericId,
				managedBy: validStaffGroup.group
			});
		} else {
			await locals.db.insert(schema.endUser).values({
				managedBy: validStaffGroup.group
			});
		}

		await createLog(locals.db, staff.id, staff.group, 'create_endUser');

		return { success: true };
	}
};
