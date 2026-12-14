import * as schema from '$lib/server/db/schema';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { and, asc, count, desc, eq, getTableColumns, ilike, or, sql, gte, lte } from 'drizzle-orm';
import { dayBound } from '#lib/utils.ts';

function expiresWithinNextMonth() {
	return sql`
		${schema.subscription.expiresAt} >= ((CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Copenhagen')::date)
		AND ${schema.subscription.expiresAt} <=
			(((CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Copenhagen')::date) + INTERVAL '1 month')
	`;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const staff = locals.user;
	if (!staff) throw error(401, 'You must be signed in to view subscriptions');

	const params = url.searchParams;
	const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
	const pageSize = Math.max(1, Number(url.searchParams.get('size')) || 10);
	const filter = url.searchParams.get('filter') ?? '';
	const sortParam = url.searchParams.get('sort');
	const showArchived = url.searchParams.get('showArchived') === 'true';
	const sort = (sortParam && sortParam !== 'none' ? sortParam : 'status') as
		| 'licenseKey'
		| 'customerId'
		| 'type'
		| 'status'
		| 'devices'
		| 'createdAt'
		| 'invoiceCreatedAt'
		| 'updatedAt'
		| 'expiresAt'
		| 'managedBy';
	const direction: 'asc' | 'desc' = url.searchParams.get('direction') === 'desc' ? 'desc' : 'asc';

	const latestInvoice = locals.db
		.selectDistinctOn([schema.invoice.licenseKey], {
			licenseKey: schema.invoice.licenseKey,
			status: schema.invoice.status,
			createdAt: schema.invoice.createdAt
		})
		.from(schema.invoice)
		.innerJoin(schema.subscription, eq(schema.invoice.licenseKey, schema.subscription.licenseKey))
		.where(
			gte(schema.invoice.createdAt, sql`${schema.subscription.expiresAt} - INTERVAL '1 month'`)
		)
		.orderBy(schema.invoice.licenseKey, desc(schema.invoice.createdAt), desc(schema.invoice.id))
		.as('latest_invoice');

	const conditions = [];
	if (staff.group !== 'INNOVAID') conditions.push(eq(schema.endUser.managedBy, staff.group));

	conditions.push(eq(schema.subscription.autoRenew, false));
	conditions.push(expiresWithinNextMonth());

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
				ilike(schema.endUser.managedBy, pattern)
			)
		);
	}

	// Static filters
	const type = schema.subscription.type.enumValues.find((s) => s === params.get('type'));
	if (type) conditions.push(eq(schema.subscription.type, type));

	const managedByFilter = groups.find((g) => g.name === params.get('managedBy'));
	if (managedByFilter) conditions.push(eq(schema.endUser.managedBy, managedByFilter.name));

	const statusFilter = params.get('status');
	if (statusFilter === 'archived') conditions.push(eq(schema.subscription.archived, true));
	else if (statusFilter === 'sent' || statusFilter === 'paid')
		conditions.push(
			eq(schema.subscription.archived, false),
			eq(latestInvoice.status, statusFilter)
		);
	else if (!showArchived) conditions.push(eq(schema.subscription.archived, false));

	conditions.push(or(eq(schema.subscription.type, 'home+'), eq(schema.subscription.type, 'pro+')));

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

	const statusSort = sql<number>`CASE
		WHEN ${schema.subscription.archived} THEN 3
		WHEN ${latestInvoice.status} IS NULL THEN 0
		WHEN ${latestInvoice.status} = 'sent' THEN 1
		WHEN ${latestInvoice.status} = 'paid' THEN 2
		ELSE 3
	END`;

	const sortColumn =
		(
			{
				licenseKey: schema.subscription.licenseKey,
				customerId: schema.subscription.customerId,
				type: schema.subscription.type,
				status: statusSort,
				devices: devicesCount,
				createdAt: schema.subscription.createdAt,
				invoiceCreatedAt: latestInvoice.createdAt,
				updatedAt: schema.subscription.updatedAt,
				expiresAt: schema.subscription.expiresAt,
				managedBy: schema.endUser.managedBy
			} as const
		)[sort] ?? schema.subscription.licenseKey;

	const orderBy = direction === 'desc' ? desc(sortColumn) : asc(sortColumn);

	const subscriptions = await locals.db
		.select({
			...getTableColumns(schema.subscription),
			devices: devicesCount,
			managedBy: schema.endUser.managedBy,
			status: latestInvoice.status,
			invoiceCreatedAt: latestInvoice.createdAt
		})
		.from(schema.subscription)
		.innerJoin(schema.endUser, eq(schema.subscription.endUserId, schema.endUser.id))
		.leftJoin(latestInvoice, eq(schema.subscription.licenseKey, latestInvoice.licenseKey))
		.where(where)
		.orderBy(orderBy)
		.limit(pageSize)
		.offset((page - 1) * pageSize);

	const [{ total }] = await locals.db
		.select({ total: count() })
		.from(schema.subscription)
		.innerJoin(schema.endUser, eq(schema.subscription.endUserId, schema.endUser.id))
		.leftJoin(latestInvoice, eq(schema.subscription.licenseKey, latestInvoice.licenseKey))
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
	createInvoice: async ({ request, locals }) => {
		const staff = locals.user;
		if (!locals.session || !staff)
			return fail(401, { message: 'You must be signed in to create invoices.' });

		if (staff.role === 'supporter')
			return fail(403, { message: 'You do not have permission to create invoices.' });

		const formData = await request.formData();
		const rawLicenseKey = formData.get('licenseKey');
		const rawStatus = formData.get('status');
		if (
			typeof rawLicenseKey !== 'string' ||
			!/^[1-9]\d*$/.test(rawLicenseKey) ||
			!Number.isSafeInteger(Number(rawLicenseKey))
		)
			return fail(400, { message: 'Please provide a valid license key.' });

		if (rawStatus !== 'sent' && rawStatus !== 'paid')
			return fail(400, { message: 'Please provide a valid invoice status.' });

		const subscriptionConditions = [
			eq(schema.subscription.licenseKey, rawLicenseKey),
			eq(schema.subscription.autoRenew, false),
			eq(schema.subscription.archived, false),
			expiresWithinNextMonth()
		];
		if (staff.group !== 'INNOVAID')
			subscriptionConditions.push(eq(schema.endUser.managedBy, staff.group));

		const [subscription] = await locals.db
			.select({ licenseKey: schema.subscription.licenseKey })
			.from(schema.subscription)
			.innerJoin(schema.endUser, eq(schema.subscription.endUserId, schema.endUser.id))
			.where(and(...subscriptionConditions))
			.limit(1);

		if (!subscription) return fail(404, { message: 'Subscription not found.' });

		await locals.db
			.insert(schema.invoice)
			.values({ licenseKey: subscription.licenseKey, status: rawStatus });

		return { success: true, status: rawStatus };
	},
	archiveSubscription: async ({ request, locals }) => {
		const staff = locals.user;
		if (!locals.session || !staff)
			return fail(401, { message: 'You must be signed in to archive subscriptions.' });

		if (staff.role === 'supporter')
			return fail(403, { message: 'You do not have permission to archive subscriptions.' });

		const formData = await request.formData();
		const rawLicenseKey = formData.get('licenseKey');
		if (
			typeof rawLicenseKey !== 'string' ||
			!/^[1-9]\d*$/.test(rawLicenseKey) ||
			!Number.isSafeInteger(Number(rawLicenseKey))
		)
			return fail(400, { message: 'Please provide a valid license key.' });

		const subscriptionConditions = [
			eq(schema.subscription.licenseKey, rawLicenseKey),
			eq(schema.subscription.autoRenew, false),
			eq(schema.subscription.archived, false),
			expiresWithinNextMonth()
		];
		if (staff.group !== 'INNOVAID')
			subscriptionConditions.push(eq(schema.endUser.managedBy, staff.group));

		const [subscription] = await locals.db
			.select({ licenseKey: schema.subscription.licenseKey })
			.from(schema.subscription)
			.innerJoin(schema.endUser, eq(schema.subscription.endUserId, schema.endUser.id))
			.where(and(...subscriptionConditions))
			.limit(1);

		if (!subscription) return fail(404, { message: 'Subscription not found.' });

		await locals.db
			.update(schema.subscription)
			.set({ archived: true })
			.where(eq(schema.subscription.licenseKey, subscription.licenseKey));

		return { success: true };
	},
	unarchiveSubscription: async ({ request, locals }) => {
		const staff = locals.user;
		if (!locals.session || !staff)
			return fail(401, { message: 'You must be signed in to unarchive subscriptions.' });

		if (staff.role === 'supporter')
			return fail(403, { message: 'You do not have permission to unarchive subscriptions.' });

		const formData = await request.formData();
		const rawLicenseKey = formData.get('licenseKey');
		if (
			typeof rawLicenseKey !== 'string' ||
			!/^[1-9]\d*$/.test(rawLicenseKey) ||
			!Number.isSafeInteger(Number(rawLicenseKey))
		)
			return fail(400, { message: 'Please provide a valid license key.' });

		const subscriptionConditions = [
			eq(schema.subscription.licenseKey, rawLicenseKey),
			eq(schema.subscription.autoRenew, false),
			eq(schema.subscription.archived, true),
			expiresWithinNextMonth()
		];
		if (staff.group !== 'INNOVAID')
			subscriptionConditions.push(eq(schema.endUser.managedBy, staff.group));

		const [subscription] = await locals.db
			.select({ licenseKey: schema.subscription.licenseKey })
			.from(schema.subscription)
			.innerJoin(schema.endUser, eq(schema.subscription.endUserId, schema.endUser.id))
			.where(and(...subscriptionConditions))
			.limit(1);

		if (!subscription) return fail(404, { message: 'Subscription not found.' });

		await locals.db
			.update(schema.subscription)
			.set({ archived: false })
			.where(eq(schema.subscription.licenseKey, subscription.licenseKey));

		return { success: true };
	}
};
