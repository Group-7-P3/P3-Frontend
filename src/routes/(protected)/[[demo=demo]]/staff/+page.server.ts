import * as schema from '$lib/server/db/schema';
import { error } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { dayBound, stringCheck, stringCheckTrim } from '#lib/utils.ts';
import { fail } from '@sveltejs/kit';
import { hashPassword } from 'better-auth/crypto';
import { randomUUID } from 'node:crypto';
import { groupRules } from '#lib/utils.ts';
import { and, asc, count, desc, eq, ilike, inArray, ne, or, gte, lte } from 'drizzle-orm';
import { roles, type Role } from '#lib/types.ts';
import { createLog } from '#lib/server-utils.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
	const staffUser = locals.user;
	if (!staffUser) throw error(401, 'You must be signed in to view this page');

	if (!staffUser.role || staffUser.role === 'supporter') {
		throw error(403, 'Only owners and admins can access the Staff page');
	}

	const params = url.searchParams;
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
	const pageSize = Math.max(1, Number(url.searchParams.get('size')) || 10);
	const filter = url.searchParams.get('filter') ?? '';
	const sortParam = url.searchParams.get('sort');
	const sort = sortParam && sortParam !== 'none' ? sortParam : '';
	const direction: 'asc' | 'desc' = url.searchParams.get('direction') === 'desc' ? 'desc' : 'asc';
	const conditions = [];

	// Ensure INNOVAID admins don't see other INNOVAID admins.
	if (staffUser.role === 'admin' && staffUser.group === 'INNOVAID') {
		conditions.push(
			inArray(schema.staff.role, ['supporter', 'admin']),
			or(ne(schema.staff.role, 'admin'), ne(schema.staff.group, 'INNOVAID'))
		);
	}

	if (staffUser.group !== 'INNOVAID') {
		conditions.push(eq(schema.staff.group, staffUser.group), eq(schema.staff.role, 'supporter'));
	}

	const groups = await locals.db.select().from(schema.group);

	// Text search
	const searchFilter = filter.trim();
	if (searchFilter) {
		const pattern = `%${searchFilter}%`;
		conditions.push(
			or(
				ilike(schema.staff.id, pattern),
				ilike(schema.staff.name, pattern),
				ilike(schema.staff.email, pattern),
				// ilike(sql`${schema.staff.createdAt}::text`, pattern),
				// ilike(sql`${schema.staff.updatedAt}::text`, pattern),
				ilike(schema.staff.role, pattern),
				ilike(schema.staff.group, pattern)
			)
		);
	}

	// Static filters
	const role = roles.find((r) => r === params.get('role'));
	if (role) conditions.push(eq(schema.staff.role, role));

	const groupFilter = groups.find((g) => g.name === params.get('group'));
	if (groupFilter) conditions.push(eq(schema.staff.group, groupFilter.name));

	for (const [column, key] of [
		[schema.staff.createdAt, 'createdAt'],
		[schema.staff.updatedAt, 'updatedAt']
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
				id: schema.staff.id,
				name: schema.staff.name,
				email: schema.staff.email,
				createdAt: schema.staff.createdAt,
				updatedAt: schema.staff.updatedAt,
				role: schema.staff.role,
				group: schema.staff.group
			} as const
		)[sort as 'id' | 'name' | 'email' | 'createdAt' | 'updatedAt' | 'role' | 'group'] ??
		schema.staff.id;
	const orderBy = direction === 'desc' ? desc(sortColumn) : asc(sortColumn);

	const [staff, [{ total }]] = await Promise.all([
		locals.db
			.select()
			.from(schema.staff)
			.where(where)
			.orderBy(orderBy)
			.limit(pageSize)
			.offset((page - 1) * pageSize),
		locals.db.select({ total: count() }).from(schema.staff).where(where)
	]);

	return {
		staff,
		total,
		page,
		pageSize,
		filter,
		sort,
		direction,
		groups,
		currentUser: {
			role: staffUser.role,
			group: staffUser.group
		}
	};
};

export const actions = {
	createStaff: async ({ locals, request }) => {
		type UserCreationErrorCode = 'mail' | 'drizzle' | 'auth';

		class StaffCreationError extends Error {
			code: UserCreationErrorCode;

			constructor(code: UserCreationErrorCode, message: string, cause?: unknown) {
				super(message, { cause });
				this.name = 'userCreationErrorCode';
				this.code = code;
			}
		}

		async function createStaff(
			email: string,
			name: string,
			role: Role,
			group: string,
			password: string
		) {
			const staff = locals.user;
			if (!staff) throw new StaffCreationError('auth', `Could not authenticate user.`, error);

			// Checks if the email already has a staff
			let existingStaff;
			try {
				existingStaff = await locals.db
					.select()
					.from(schema.staff)
					.where(eq(schema.staff.email, email));
			} catch (error) {
				throw new StaffCreationError('drizzle', `Could not check if staff exists.`, error);
			}

			if (existingStaff.length > 0)
				throw new StaffCreationError('mail', `Staff with email ${email} already exists.`);

			let hashedPassword;
			try {
				hashedPassword = await hashPassword(password);
			} catch (error) {
				throw new StaffCreationError('auth', 'Could not hash password.', error);
			}

			const staffId = randomUUID();

			// Writes to the db, wrapped to ensure both actions succeed or fail together
			// Runs transaction through tx package, if either fails, dbd.transaction fails
			// and doesn't commit anything to the db
			try {
				await locals.db.transaction(async (tx) => {
					await tx.insert(schema.staff).values({
						id: staffId,
						name,
						email,
						emailVerified: true,
						role,
						group
					});

					await tx.insert(schema.account).values({
						id: randomUUID(),
						userId: staffId,
						accountId: staffId, // Must match userId for Better Auth credential login
						providerId: 'credential',
						password: hashedPassword,
						createdAt: new Date(),
						updatedAt: new Date()
					});
				});

				await createLog(locals.db, staff.id, staff.group, 'create_staff', `ID: ${staffId}`);
			} catch (error) {
				throw new StaffCreationError('drizzle', `Could not save the new user.`, error);
			}
		}

		if (!locals.user)
			return fail(401, {
				errors: { general: 'You must be signed in to create a new staff member.' }
			});

		if (locals.user.role !== 'owner' && locals.user.role !== 'admin')
			return fail(403, {
				errors: { general: 'You do not have permission to create a new staff member.' }
			});

		const data = await request.formData();
		const errors: Record<string, string> = {};

		// Extract and validate form data
		const name = stringCheckTrim(data.get('newStaffName'));
		const emailRaw = stringCheckTrim(data.get('newStaffEmail'));
		const email = emailRaw?.toLowerCase() ?? null;
		const newStaffRole = data.get('newStaffRole') as Role | null;
		let group = stringCheckTrim(data.get('newStaffDistributor'));
		const password = stringCheck(data.get('newStaffPassword'));
		const repeatPassword = stringCheck(data.get('repeatPassword'));
		let role: Role;
		console.log(group);

		// Name checks
		if (name === null) errors.name = 'Name is required.';
		else if (name.length < 2) errors.name = 'Name must be at least 2 characters.';
		else if (name.length > 100) errors.name = 'Name can be at most 100 characters.';
		else if (!/^[\p{L}\s'.-]+$/u.test(name))
			errors.name = 'Name can only contain letters, spaces, apostrophes, dots and dashes.';

		// Email checks
		if (email === null) errors.email = 'Email is required.';
		else if (email.length > 254) errors.email = 'Email is too long.';
		else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
			errors.email = 'Please enter a valid email address.';

		// Group check
		if (locals.user.role === 'admin') group = locals.user.group;
		else if (group === null) errors.group = 'Group is required';
		else if (group.length > 60) errors.group = 'Group can at most be 60 characters';

		// Password checks, contains same rules as the password rules in the settings page
		if (password === null || repeatPassword === null)
			errors.password = 'Password and repeat password are required.';
		else if (password !== repeatPassword) errors.password = 'Passwords do not match.';
		else if (password.length < 8) errors.password = 'Password must be at least 8 characters long.';
		else if (password.length > 100)
			errors.password = 'Password can be at most 100 characters long.';
		else if (groupRules.filter((r) => r.test(password)).length < 3)
			errors.password = 'Password needs to fulfill 3 of the 4 rules';

		if (locals.user.role === 'owner' && newStaffRole === 'admin') role = 'admin';
		else role = 'supporter';

		if (
			Object.keys(errors).length > 0 ||
			name === null ||
			email === null ||
			group === null ||
			password === null
		)
			return fail(400, { errors });

		try {
			await createStaff(email, name, role, group, password);
		} catch (error) {
			if (error instanceof StaffCreationError && error.code === 'mail') {
				errors.email = `User with ${email} already exists`;
				return fail(400, { errors });
			}
			errors.general = 'Could not create user';
			return fail(500, { errors });
		}

		return {
			success: true,
			message: `New staff member ${name} created successfully.`
		};
	},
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
				errors: { general: 'You must be signed in to create a new staff member.' }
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
} satisfies Actions;
