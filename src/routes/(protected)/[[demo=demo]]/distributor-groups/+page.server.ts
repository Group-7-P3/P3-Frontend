import * as schema from '#lib/server/db/schema.ts';
import { error } from '@sveltejs/kit';
import { ilike, and, desc, asc, count } from 'drizzle-orm';
import type { PageServerLoad, Actions } from './$types';
import { stringCheckTrim } from '#lib/utils.ts';
import { fail } from '@sveltejs/kit';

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

export const actions: Actions = {
	createDistributor: async ({ locals, request }) => {
		type DistributorCreationErrorCode = 'drizzle' | 'auth';

		class DistributorCreationError extends Error {
			code: DistributorCreationErrorCode;

			constructor(code: DistributorCreationErrorCode, message: string, cause?: unknown) {
				super(message, { cause });
				this.name = 'distributorCreationErrorCode';
				this.code = code;
			}
		}
		if (!locals.user) {
			return fail(401, {
				errors: { general: 'You must be signed in to create a new distributor group.' }
			});
		}

		if (locals.user.role !== 'owner') {
			return fail(403, {
				errors: { general: 'You do not have permission to create a new distributor group' }
			});
		}

		const data = await request.formData();
		const errors: Record<string, string> = {};
		const distributorGroup = stringCheckTrim(data.get('newDistributorGroup'));

		// Tal bogstaver max 50 tegn
		if (distributorGroup === null) {
			errors.distributor = "Can't be empty";
		} else if (distributorGroup.length > 50) {
			errors.distributor = 'Distributor name is too long.';
		} else if (!/^[\p{L}\d]+(?: [\p{L}\d]+)*$/u.test(distributorGroup)) {
			errors.distributor = 'Use only letters, numbers and single spaces.';
		}

		if (Object.keys(errors).length > 0 || distributorGroup === null) {
			return fail(400, { errors });
		}

		async function createDistributor(newGroup: string) {
			// Check if group exists
			let groups;
			try {
				groups = await locals.db.select().from(schema.group);
				const groupNames = groups.map((group) => group.name);
				if (groupNames.includes(newGroup)) {
					throw new Error();
				}
			} catch (error) {
				throw new DistributorCreationError('drizzle', `Distributor already exists.`, error);
			}

			// Writes to the db, wrapped to ensure both actions succeed or fail together
			// Runs transaction through tx package, if either fails, dbd.transaction fails
			// and doesn't commit anything to the db

			const newGroupObject = { name: newGroup };

			try {
				await locals.db.insert(schema.group).values(newGroupObject).returning();
			} catch (error) {
				throw new DistributorCreationError('drizzle', `Could not save new group.`, error);
			}
		}

		try {
			await createDistributor(distributorGroup);
		} catch (error) {
			if (error instanceof DistributorCreationError && error.code === 'drizzle') {
				errors.distributor = `${distributorGroup} already exists`;
				return fail(400, { errors });
			}
			errors.general = 'Could not create user';
			return fail(500, { errors });
		}

		return {
			success: true,
			message: `New distributor: ${distributorGroup} has been created successfully.`
		};
	}
};
