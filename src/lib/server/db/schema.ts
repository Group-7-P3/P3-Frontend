import {
	invoiceStatusTypes,
	logTypes,
	productStatusTypes,
	severityTypes,
	subscriptionTypes
} from '#lib/types.ts';
import { relations, sql } from 'drizzle-orm';
import {
	pgTable,
	pgEnum,
	check,
	serial,
	integer,
	text,
	date,
	timestamp,
	primaryKey,
	index,
	boolean,
	varchar
} from 'drizzle-orm/pg-core';

export const subscriptionType = pgEnum('subscription_type', subscriptionTypes);
export const productStatus = pgEnum('product_status', productStatusTypes);
export const severityType = pgEnum('severity_type', severityTypes);
export const logType = pgEnum('log_type', logTypes);
export const invoiceType = pgEnum('invoice_type', invoiceStatusTypes);

export const endUser = pgTable(
	'user',
	{
		id: serial('id').primaryKey(),
		managedBy: text('managed_by')
			.notNull()
			.default('INNOVAID')
			.references(() => group.name),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
		archived: boolean('archived').notNull().default(false)
	},
	(table) => [index('user_managed_by_idx').on(table.managedBy)]
);

export const subscription = pgTable(
	'subscription',
	{
		id: serial('id').primaryKey(),
		licenseKey: varchar('license_key', { length: 19 })
			.notNull()
			.unique()
			.default(
				sql`UPPER(regexp_replace(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16), '(.{4})(?!$)', '\\1-', 'g'))`
			),
		endUserId: integer('end_user_id')
			.notNull()
			.references(() => endUser.id, {
				onDelete: 'cascade',
				onUpdate: 'cascade'
			}),
		customerId: integer('customer_id').notNull(),
		type: subscriptionType('type').notNull().default('home'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
		expiresAt: date('expires_at'),
		autoRenew: boolean('auto_renew').notNull().default(false),
		paymentProvider: text('payment_provider'),
		externalPaymentReference: text('external_payment_reference'),
		archived: boolean('archived').notNull().default(false)
	},
	(table) => [
		index('subscription_user_id_idx').on(table.endUserId),
		check(
			'subscription_plus_requires_expiration',
			sql`${table.type} NOT IN ('home+', 'pro+') OR ${table.expiresAt} IS NOT NULL`
		)
	]
);

export const product = pgTable('product', {
	serialNumber: integer('serial_number').primaryKey(),
	status: productStatus('status').notNull().default('inactive'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
	archived: boolean('archived').notNull().default(false)
});

export const activity = pgTable(
	'activity',
	{
		activity: text('activity').notNull(),
		time: timestamp('time', { withTimezone: true }).notNull().defaultNow(),
		seconds: integer('seconds').notNull().default(0),
		managedBy: text('managed_by')
			.notNull()
			.default('INNOVAID')
			.references(() => group.name)
	},
	(table) => [primaryKey({ columns: [table.activity, table.time] })]
);

export const group = pgTable('group', {
	name: text('name').primaryKey()
});

export const productType = pgTable('product_type', {
	id: integer('id').primaryKey(),
	type: text('type').notNull()
});

export const log = pgTable('log', {
	id: serial('id').primaryKey(),
	by: text('by').notNull(),
	group: text('group')
		.notNull()
		.references(() => group.name),
	severity: severityType('severity').default('minor').notNull(),
	type: logType('type').notNull(),
	message: text('message'),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const invoice = pgTable('invoice', {
	id: serial('id').primaryKey(),
	status: invoiceType('status').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	licenseKey: varchar('license_key')
		.notNull()
		.references(() => subscription.licenseKey, { onDelete: 'cascade' })
});

export const subscriptionToProduct = pgTable(
	'subscription_to_product',
	{
		licenseKey: varchar('license_key')
			.notNull()
			.references(() => subscription.licenseKey, { onDelete: 'cascade' }),
		serialNumber: integer('serial_number')
			.notNull()
			.references(() => product.serialNumber, { onDelete: 'cascade' })
	},
	(table) => [
		primaryKey({ columns: [table.licenseKey, table.serialNumber] }),
		index('subscription_to_product_serial_number_idx').on(table.serialNumber)
	]
);

export const userRelations = relations(endUser, ({ many }) => ({
	subscription: many(subscription, {
		relationName: 'userToSubscriptions'
	})
}));

export const subscriptionRelations = relations(subscription, ({ many, one }) => ({
	user: one(endUser, {
		fields: [subscription.endUserId],
		references: [endUser.id],
		relationName: 'userToSubscriptions'
	}),
	subscriptionToProduct: many(subscriptionToProduct)
}));

export const productRelations = relations(product, ({ many }) => ({
	subscriptionToProduct: many(subscriptionToProduct)
}));

export const subscriptionToProductRelations = relations(subscriptionToProduct, ({ one }) => ({
	subscription: one(subscription, {
		fields: [subscriptionToProduct.licenseKey],
		references: [subscription.licenseKey]
	}),
	product: one(product, {
		fields: [subscriptionToProduct.serialNumber],
		references: [product.serialNumber]
	})
}));

export * from './auth.schema';
