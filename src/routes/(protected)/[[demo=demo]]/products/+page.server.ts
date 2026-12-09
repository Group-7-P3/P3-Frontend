import { fail, type Actions } from '@sveltejs/kit';
import * as schema from '#lib/server/db/schema.ts';
import { error } from '@sveltejs/kit';
import {
	eq,
	or,
	ilike,
	sql,
	and,
	desc,
	asc,
	gte,
	lte,
	getTableColumns,
	countDistinct
} from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { dayBound } from '#lib/utils.ts';
import { createLog } from '#lib/server-utils.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
	const staff = locals.user;
	if (!locals.isDemo && !staff) error(401, 'You must be signed in to view products');

	const params = url.searchParams;
	const page = Math.max(1, Number(params.get('page')) || 1);
	const pageSize = Math.max(1, Number(params.get('size')) || 10);
	const filter = params.get('filter') ?? '';
	const sortParam = params.get('sort');
	const showArchived = url.searchParams.get('showArchived') === 'true';
	const sort = sortParam && sortParam !== 'none' ? sortParam : '';
	const direction: 'asc' | 'desc' = params.get('direction') === 'desc' ? 'desc' : 'asc';

	const conditions = [];

	const groups = await locals.db.select().from(schema.group);

	// Group scoping applies to real staff only; the public demo shows everything
	if (!locals.isDemo && staff && staff.group !== 'INNOVAID')
		conditions.push(eq(schema.endUser.managedBy, staff.group));

	// Text search
	const searchFilter = filter.trim();
	if (searchFilter) {
		const pattern = `%${searchFilter}%`;
		conditions.push(
			or(
				ilike(sql`${schema.product.serialNumber}::text`, pattern),
				ilike(sql`${schema.product.status}::text`, pattern),
				ilike(schema.productType.type, pattern),
				ilike(schema.endUser.managedBy, pattern)
			)
		);
	}

	// Find product types
	const productTypes = await locals.db.select().from(schema.productType);

	// Static filters
	const statusFilter = params.get('status');
	if (statusFilter === 'archived') {
		conditions.push(eq(schema.product.archived, true));
	} else if (statusFilter === 'active' || statusFilter === 'inactive') {
		conditions.push(eq(schema.product.archived, false), eq(schema.product.status, statusFilter));
	} else if (!showArchived) {
		conditions.push(eq(schema.product.archived, false));
	}

	const managedBy = groups.find((g) => g.name === params.get('managedBy'));
	if (managedBy) conditions.push(eq(schema.endUser.managedBy, managedBy.name));

	const productType = productTypes.find((pt) => pt.type === params.get('type'));
	if (productType) conditions.push(eq(schema.productType.type, productType.type));

	for (const [column, key] of [
		[schema.product.createdAt, 'createdAt'],
		[schema.product.updatedAt, 'updatedAt']
	] as const) {
		const from = dayBound(params.get(`${key}From`), false);
		const to = dayBound(params.get(`${key}To`), true);
		if (from) conditions.push(gte(column, from));
		if (to) conditions.push(lte(column, to));
	}

	const where = conditions.length ? and(...conditions) : undefined;

	const statusSort = sql<string>`CASE
		WHEN ${schema.product.archived} THEN 'Archived'
		ELSE initcap(${schema.product.status}::text)
	END`;

	const sortColumn =
		(
			{
				serialNumber: schema.product.serialNumber,
				status: statusSort,
				type: schema.productType.type,
				createdAt: schema.product.createdAt,
				updatedAt: schema.product.updatedAt,
				managedBy: schema.endUser.managedBy
			} as const
		)[sort as 'serialNumber' | 'status' | 'type' | 'createdAt' | 'updatedAt' | 'managedBy'] ??
		schema.product.serialNumber;

	const orderBy = direction === 'desc' ? desc(sortColumn) : asc(sortColumn);

	const productTypeJoin = eq(
		sql`(${schema.product.serialNumber} / 1000) % 100`,
		schema.productType.id
	);

	const [products, [{ total }]] = await Promise.all([
		locals.db
			.selectDistinct({
				...getTableColumns(schema.product),
				managedBy: schema.endUser.managedBy,
				type: schema.productType.type,
				statusSort
			})
			.from(schema.product)
			.innerJoin(
				schema.subscriptionToProduct,
				eq(schema.product.serialNumber, schema.subscriptionToProduct.serialNumber)
			)
			.innerJoin(
				schema.subscription,
				eq(schema.subscriptionToProduct.licenseKey, schema.subscription.licenseKey)
			)
			.innerJoin(schema.endUser, eq(schema.subscription.endUserId, schema.endUser.id))
			.leftJoin(schema.productType, productTypeJoin) // Changed to leftJoin
			.where(where)
			.orderBy(orderBy)
			.limit(pageSize)
			.offset((page - 1) * pageSize),
		locals.db
			.select({ total: countDistinct(schema.product.serialNumber) })
			.from(schema.product)
			.innerJoin(
				schema.subscriptionToProduct,
				eq(schema.product.serialNumber, schema.subscriptionToProduct.serialNumber)
			)
			.innerJoin(
				schema.subscription,
				eq(schema.subscriptionToProduct.licenseKey, schema.subscription.licenseKey)
			)
			.innerJoin(schema.endUser, eq(schema.subscription.endUserId, schema.endUser.id))
			.leftJoin(schema.productType, productTypeJoin) // Keep joins identical
			.where(where)
	]);

	return {
		products,
		total,
		page,
		pageSize,
		filter,
		sort,
		direction,
		groups,
		productTypes
	};
};

export const actions: Actions = {
	createProductGroup: async ({ request, locals }) => {
		const staff = locals.user;
		if (!locals.session || staff?.role !== 'owner') return fail(403, { message: 'Unauthorized' });

		const formData = await request.formData();

		const rawId =
			formData.get('id') ??
			formData.get('productID') ??
			formData.get('newProductID') ??
			formData.get('ID');
		const rawType = formData.get('type')?.toString().trim();

		console.log('Received:', { rawId, rawType });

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
			await createLog(locals.db, staff.id, staff.group, 'create_product_group', `ID: ${id}`);
			return { success: true };
		} catch (err) {
			console.error('Failed to create product type:', err);
			return fail(500, { message: 'Could not create product group (ID might exist already).' });
		}
	}
};
