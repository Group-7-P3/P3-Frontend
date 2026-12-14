import { fail, type Actions } from '@sveltejs/kit';
import * as schema from '#lib/server/db/schema.ts';
import { error } from '@sveltejs/kit';
import { eq, or, ilike, sql, and, desc, asc, getTableColumns, countDistinct } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { createLog } from '#lib/server-utils.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
	const staff = locals.user;
	if (!staff) error(401, 'You must be signed in to view product types');

	const isOwner = staff.role === 'owner';
	if (!isOwner) throw error(403, 'Only owners can access the Product Types');

	const params = url.searchParams;
	const page = Math.max(1, Number(params.get('page')) || 1);
	const pageSize = Math.max(1, Number(params.get('size')) || 10);
	const filter = params.get('filter') ?? '';
	const sortParam = params.get('sort');
	const sort = sortParam && sortParam !== 'none' ? sortParam : '';
	const direction: 'asc' | 'desc' = params.get('direction') === 'desc' ? 'desc' : 'asc';

	const conditions = [];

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

	const where = conditions.length ? and(...conditions) : undefined;

	const sortColumn =
		(
			{
				id: schema.productType.id,
				type: schema.productType.type
			} as const
		)[sort as 'id' | 'type'] ?? schema.productType.id;

	const orderBy = direction === 'desc' ? desc(sortColumn) : asc(sortColumn);

	const [productTypes, [{ total }]] = await Promise.all([
		locals.db
			.selectDistinct({
				...getTableColumns(schema.productType)
			})
			.from(schema.productType)
			.where(where)
			.orderBy(orderBy)
			.limit(pageSize)
			.offset((page - 1) * pageSize),
		locals.db
			.select({ total: countDistinct(schema.productType.id) })
			.from(schema.productType)
			.where(where)
	]);

	return {
		productTypes,
		total,
		page,
		pageSize,
		filter,
		sort,
		direction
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
