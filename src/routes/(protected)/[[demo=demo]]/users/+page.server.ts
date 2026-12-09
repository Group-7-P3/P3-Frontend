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
		WHERE ${schema.subscription.userId} = ${schema.user.id}
	)`;

	const conditions = [];
	if (staff.group !== 'INNOVAID') conditions.push(eq(schema.user.managedBy, staff.group));

	const groups = await locals.db.select().from(schema.group);

	// Text search
	const searchFilter = filter.trim();
	if (searchFilter) {
		const pattern = `%${searchFilter}%`;
		conditions.push(
			or(
				ilike(sql`${schema.user.id}::text`, pattern),
				ilike(schema.user.managedBy, pattern),
				// ilike(sql`${schema.user.createdAt}::text`, pattern),
				// ilike(sql`${schema.user.updatedAt}::text`, pattern),
				ilike(sql`${subscriptionCount}::text`, pattern)
			)
		);
	}

	// Static filters
	const managedByFilter = groups.find((g) => g.name === params.get('managedBy'));
	if (managedByFilter) conditions.push(eq(schema.user.managedBy, managedByFilter.name));

	const statusFilter = params.get('status');
	if (statusFilter === 'archived') {
		conditions.push(eq(schema.user.archived, true));
	} else if (statusFilter === 'active') {
		conditions.push(eq(schema.user.archived, false));
	} else if (!showArchived) {
		conditions.push(eq(schema.user.archived, false));
	}

	for (const [column, key] of [
		[schema.user.createdAt, 'createdAt'],
		[schema.user.updatedAt, 'updatedAt']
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
				userId: schema.user.id,
				status: sql<string>`CASE WHEN ${schema.user.archived} THEN 'Archived' ELSE 'Active' END`,
				managedBy: schema.user.managedBy,
				createdAt: schema.user.createdAt,
				updatedAt: schema.user.updatedAt,
				subscriptions: subscriptionCount
			} as const
		)[sort as 'userId' | 'status' | 'managedBy' | 'createdAt' | 'updatedAt' | 'subscriptions'] ??
		schema.user.id;

	const orderBy = direction === 'desc' ? desc(sortColumn) : asc(sortColumn);

	const users = await locals.db
		.select({
			...getTableColumns(schema.user),
			subscriptions: subscriptionCount
		})
		.from(schema.user)
		.where(where)
		.orderBy(orderBy)
		.limit(pageSize)
		.offset((page - 1) * pageSize);
	const [{ total }] = await locals.db.select({ total: count() }).from(schema.user).where(where);

	// Get distributor from the actual staff groups that exist
	const staffGroups = await locals.db
		.selectDistinct({ value: schema.staff.group })
		.from(schema.staff)
		.orderBy(asc(schema.staff.group));

	const distributors = staffGroups
		.map((row) => row.value)
		.filter((val): val is string => Boolean(val));

	return {
		users,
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
				.select({ id: schema.user.id })
				.from(schema.user)
				.where(eq(schema.user.id, numericId));

			if (existing.length > 0) {
				return fail(400, { message: `User ID ${numericId} already exists.` });
			}

			await locals.db.insert(schema.user).values({
				id: numericId,
				managedBy: validStaffGroup.group
			});
		} else {
			await locals.db.insert(schema.user).values({
				managedBy: validStaffGroup.group
			});
		}

		await createLog(locals.db, staff.id, staff.group, 'create_user');

		return { success: true };
	}
};
