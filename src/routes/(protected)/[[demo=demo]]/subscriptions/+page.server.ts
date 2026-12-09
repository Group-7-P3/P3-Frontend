import { fail, type Actions } from '@sveltejs/kit';
import * as schema from '$lib/server/db/schema';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { and, asc, count, desc, eq, getTableColumns, ilike, or, sql, gte, lte } from 'drizzle-orm';
import { dayBound } from '#lib/utils.ts';
import { createLog } from '#lib/server-utils.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
	const staff = locals.user;
	if (!staff) throw error(401, 'You must be signed in to view subscriptions');

	const params = url.searchParams;
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
	const pageSize = Math.max(1, Number(url.searchParams.get('size')) || 10);
	const filter = url.searchParams.get('filter') ?? '';
	const sortParam = url.searchParams.get('sort');
	const showArchived = url.searchParams.get('showArchived') === 'true';
	const sort = sortParam && sortParam !== 'none' ? sortParam : '';
	const direction: 'asc' | 'desc' = url.searchParams.get('direction') === 'desc' ? 'desc' : 'asc';

	const conditions = [];
	if (staff.group !== 'INNOVAID') conditions.push(eq(schema.endUser.managedBy, staff.group));

	const statusFilter = params.get('status');
	const expiredSubscription = sql`(${schema.subscription.expiresAt}::timestamp AT TIME ZONE 'UTC') < CURRENT_TIMESTAMP`;
	const groups = await locals.db.select().from(schema.group);

	// Text search
	const searchFilter = filter.trim();
	if (searchFilter) {
		const pattern = `%${searchFilter}%`;
		conditions.push(
			or(
				ilike(sql`${schema.subscription.licenseKey}::text`, pattern),
				ilike(sql`${schema.subscription.customerId}::text`, pattern),
				ilike(sql`${schema.subscription.type}::text`, pattern),
				// ilike(sql`${schema.subscription.createdAt}::text`, pattern),
				// ilike(sql`${schema.subscription.updatedAt}::text`, pattern),
				// ilike(sql`${schema.subscription.expiresAt}::text`, pattern),
				ilike(schema.endUser.managedBy, pattern)
			)
		);
	}

	// Static filters
	const type = schema.subscription.type.enumValues.find((s) => s === params.get('type'));
	if (type) conditions.push(eq(schema.subscription.type, type));

	const rawAutoRenew = params.get('autoRenew');
	const autoRenew = rawAutoRenew === 'true' ? true : rawAutoRenew === 'false' ? false : undefined;
	if (autoRenew !== undefined) conditions.push(eq(schema.subscription.autoRenew, autoRenew));

	const managedByFilter = groups.find((g) => g.name === params.get('managedBy'));
	if (managedByFilter) conditions.push(eq(schema.endUser.managedBy, managedByFilter.name));

	if (statusFilter === 'archived') {
		conditions.push(eq(schema.subscription.archived, true));
	} else if (statusFilter === 'inactive') {
		conditions.push(eq(schema.subscription.archived, false), expiredSubscription);
	} else if (statusFilter === 'active') {
		conditions.push(eq(schema.subscription.archived, false), sql`NOT (${expiredSubscription})`);
	} else if (!showArchived) {
		conditions.push(eq(schema.subscription.archived, false));
	}

	for (const [column, key] of [
		[schema.subscription.createdAt, 'createdAt'],
		[schema.subscription.updatedAt, 'updatedAt'],
		[schema.subscription.expiresAt, 'expiresAt']
	] as const) {
		const from = dayBound(params.get(`${key}From`), false);
		const to = dayBound(params.get(`${key}To`), true);
		if (from) conditions.push(gte(column, from));
		if (to) conditions.push(lte(column, to));
	}

	const where = conditions.length ? and(...conditions) : undefined;

	const devicesCount = sql<number>`(
  SELECT count(*)::int
  FROM ${schema.subscriptionToProduct}
  WHERE ${schema.subscriptionToProduct.licenseKey} = ${schema.subscription.licenseKey}
)`;

	const sortColumn =
		(
			{
				licenseKey: schema.subscription.licenseKey,
				customerId: schema.subscription.customerId,
				type: schema.subscription.type,
				status: sql<string>`CASE
					WHEN ${schema.subscription.archived} THEN 'Archived'
					WHEN ${expiredSubscription} THEN 'Inactive'
					ELSE 'Active'
				END`,
				devices: devicesCount, // new
				createdAt: schema.subscription.createdAt,
				updatedAt: schema.subscription.updatedAt,
				expiresAt: schema.subscription.expiresAt,
				managedBy: schema.endUser.managedBy
			} as const
		)[
			sort as
				| 'licenseKey'
				| 'customerId'
				| 'type'
				| 'status'
				| 'devices'
				| 'createdAt'
				| 'updatedAt'
				| 'expiresAt'
				| 'managedBy'
		] ?? schema.subscription.licenseKey;

	const orderBy = direction === 'desc' ? desc(sortColumn) : asc(sortColumn);

	const subscriptions = await locals.db
		.select({
			...getTableColumns(schema.subscription),
			devices: devicesCount,
			managedBy: schema.endUser.managedBy
		})
		.from(schema.subscription)
		.innerJoin(schema.endUser, eq(schema.subscription.endUserId, schema.endUser.id))
		.where(where)
		.orderBy(orderBy)
		.limit(pageSize)
		.offset((page - 1) * pageSize);

	const [{ total }] = await locals.db
		.select({ total: count() })
		.from(schema.subscription)
		.innerJoin(schema.endUser, eq(schema.subscription.endUserId, schema.endUser.id))
		.where(where);

	return {
		subscriptions,
		total,
		page,
		pageSize,
		filter,
		sort,
		direction,
		groups,
		staff
	};
};

export const actions: Actions = {
	createSubscription: async ({ request, locals }) => {
		const staff = locals.user;

		if (!locals.session || !staff || staff.role === 'supporter') {
			return fail(403, { message: 'Unauthorized' });
		}

		const formData = await request.formData();

		const endUserId = formData.get('newUserId') ?? '';
		const customerId = formData.get('newCustomerId') ?? '';
		const type = formData.get('newType') ?? '';
		const subscriptionRenewal = formData.get('newSubscriptionRenewal') ?? '';

		if (!endUserId || isNaN(Number(endUserId)) || Number(endUserId) <= 0) {
			return fail(400, { message: 'Please enter a valid numeric End User ID.' });
		}

		const [existingUser] = await locals.db
			.select()
			.from(schema.endUser)
			.where(eq(schema.endUser.id, Number(endUserId)));

		if (!existingUser) {
			return fail(400, {
				message: `There does not exist an End User with the End User id: ${endUserId}.`
			});
		}

		if (
			staff.role !== 'owner' &&
			staff.group !== existingUser.managedBy &&
			staff.group !== 'INNOVAID'
		) {
			return fail(403, {
				message: 'You can only create subscriptions for users in your own group.'
			});
		}

		if (!customerId || isNaN(Number(customerId)) || Number(customerId) <= 0) {
			return fail(400, { message: 'Please enter a valid numeric customer ID.' });
		}

		if (!type || type === 'Choose a type') {
			return fail(400, { message: 'Please select a subscription type.' });
		}

		if (!['home', 'home+', 'pro', 'pro+'].includes(String(type))) {
			return fail(400, { error: 'Please select a valid subscription type.' });
		}

		if (!subscriptionRenewal || !['monthly', 'yearly'].includes(String(subscriptionRenewal))) {
			return fail(400, { message: 'Please select a subscription renewal.' });
		}

		const endUserIdNumber = Number(endUserId);
		const customerIdNumber = Number(customerId);

		const createdAt = new Date();
		const durationDays =
			subscriptionRenewal === 'monthly' ? 30 : subscriptionRenewal === 'yearly' ? 365 : null;
		if (durationDays === null)
			return fail(400, { message: 'Please select a valid subscription renewal.' });
		const expiresAt = new Date(createdAt);
		expiresAt.setDate(expiresAt.getDate() + durationDays);

		const expiresAtString = expiresAt.toISOString().split('T')[0];

		//--------------------------------------------------------------------------------------------
		const newSubscription = {
			endUserId: endUserIdNumber,
			customerId: customerIdNumber,
			type: type as 'home' | 'home+' | 'pro' | 'pro+',
			subscriptionRenewal,
			createdAt,
			expiresAt,
			expiresAtString
		};

		console.log('Creating subscription:', newSubscription);
		//--------------------------------------------------------------------------------------------

		try {
			const [s] = await locals.db
				.insert(schema.subscription)
				.values({
					endUserId: endUserIdNumber,
					customerId: customerIdNumber,
					type: type as 'home' | 'home+' | 'pro' | 'pro+',
					expiresAt: expiresAtString
				})
				.returning({ licenseKey: schema.subscription.licenseKey });

			await createLog(
				locals.db,
				staff.id,
				staff.group,
				'create_subscription',
				`License: ${s.licenseKey}`
			);

			return { success: true };
		} catch (err) {
			console.error('Failed to create subscription:', err);
			return fail(500, { message: 'Could not create subscription.' });
		}
	}
};
