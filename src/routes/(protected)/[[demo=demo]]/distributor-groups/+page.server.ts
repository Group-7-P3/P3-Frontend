import * as schema from '#lib/server/db/schema.ts';
import { error } from '@sveltejs/kit';
import { ilike, and, desc, asc, count } from 'drizzle-orm';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const staff = locals.user;
	if (!staff) error(401, 'You must be signed in to view Distributor Groups');

	const isOwner = staff.role === 'owner';
	if (!isOwner) throw error(403, 'Only owners can access the Distributor Groups');

	const params = url.searchParams;
	const page = Math.max(1, Number(params.get('page')) || 1);
	const pageSize = Math.max(1, Number(params.get('size')) || 10);
	const filter = params.get('filter') ?? '';
	const sortParam = params.get('sort');
	const sort = sortParam && sortParam !== 'none' ? sortParam : '';
	const direction: 'asc' | 'desc' = params.get('direction') === 'desc' ? 'desc' : 'asc';

	const conditions = [];

	const searchFilter = filter.trim();
	if (searchFilter) {
		const pattern = `%${searchFilter}%`;
		conditions.push(ilike(schema.group.name, pattern));
	}

	const where = conditions.length ? and(...conditions) : undefined;

	const orderBy = direction === 'desc' ? desc(schema.group.name) : asc(schema.group.name);

	const [groups, [{ total }]] = await Promise.all([
		locals.db
			.select()
			.from(schema.group)
			.where(where)
			.orderBy(orderBy)
			.limit(pageSize)
			.offset((page - 1) * pageSize),
		locals.db.select({ total: count() }).from(schema.group).where(where)
	]);

	return {
		groups,
		total,
		page,
		pageSize,
		filter,
		sort,
		direction
	};
};