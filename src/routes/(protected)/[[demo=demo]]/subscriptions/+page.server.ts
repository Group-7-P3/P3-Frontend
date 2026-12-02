import { fail, type Actions } from '@sveltejs/kit';
import * as schema from '$lib/server/db/schema';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { and, asc, count, desc, eq, getTableColumns, ilike, or, sql, gte, lte } from 'drizzle-orm';
import { dayBound } from '#lib/utils.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
	const staff = locals.user;
	if (!staff) throw error(401, 'You must be signed in to view subscriptions');

	const params = url.searchParams;
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
	const pageSize = Math.max(1, Number(url.searchParams.get('size')) || 10);
	const filter = url.searchParams.get('filter') ?? '';
	const sortParam = url.searchParams.get('sort');
	const sort = sortParam && sortParam !== 'none' ? sortParam : '';
	const direction: 'asc' | 'desc' = url.searchParams.get('direction') === 'desc' ? 'desc' : 'asc';

	const conditions = [];
	if (staff.group !== 'INNOVAID') conditions.push(eq(schema.user.managedBy, staff.group));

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
				ilike(schema.user.managedBy, pattern)
			)
		);
	}

	// Static filters
	const type = schema.subscription.type.enumValues.find((s) => s === params.get('type'));
	if (type) conditions.push(eq(schema.subscription.type, type));

	const managedByFilter = groups.find((g) => g.name === params.get('managedBy'));
	if (managedByFilter) conditions.push(eq(schema.user.managedBy, managedByFilter.name));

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
				devices: devicesCount, // new
				createdAt: schema.subscription.createdAt,
				updatedAt: schema.subscription.updatedAt,
				expiresAt: schema.subscription.expiresAt,
				managedBy: schema.user.managedBy
			} as const
		)[
			sort as
				| 'licenseKey'
				| 'customerId'
				| 'type'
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
			managedBy: schema.user.managedBy
		})
		.from(schema.subscription)
		.innerJoin(schema.user, eq(schema.subscription.userId, schema.user.id))
		.where(where)
		.orderBy(orderBy)
		.limit(pageSize)
		.offset((page - 1) * pageSize);

	const [{ total }] = await locals.db
		.select({ total: count() })
		.from(schema.subscription)
		.innerJoin(schema.user, eq(schema.subscription.userId, schema.user.id))
		.where(where);

	return {
		subscriptions,
		total,
		page,
		pageSize,
		filter,
		sort,
		direction,
		groups
	};
};

export const actions: Actions = {
	createSubscription: async ({ request, locals }) => {
		if (!locals.session || locals.user?.role !== 'owner') {
			return fail(403, { message: 'Unauthorized' });
		}

		
		const formData = await request.formData();
		/*
		const rawId =
			formData.get('id') ??
			formData.get('productID') ??
			formData.get('newProductID') ??
			formData.get('ID');
		const rawType = formData.get('type')?.toString().trim();

		console.log('Recived:', { rawId, rawType });

		if (!rawId || isNaN(Number(rawId)) || Number(rawId) <= 0) {
			return fail(400, { message: 'Please enter a valid numeric ID.' });
		}

		if (!rawType) {
			return fail(400, { message: 'Please enter a group name.' });
		}

		const id = Number(rawId);
		const type = rawType?.toString().trim();

		if (!type) {
			return fail(400, { message: 'Please enter a group name.' });
		}

		const existing = await locals.db
			.select()
			.from(schema.productType)
			.where(eq(schema.productType.id, id));

		if (existing.length > 0) {
			return fail(400, { message: `Product Type with ID ${id} already exists` });
		}

		try {
			await locals.db.insert(schema.productType).values({
				id,
				type
			});
			return { success: true };
		} catch (err) {
			console.error('Failed to create product type:', err);
			return fail(500, { message: 'Could not create product group (ID might exist already).' });
		}
		*/
	}
};
