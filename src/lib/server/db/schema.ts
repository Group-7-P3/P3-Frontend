import { relations } from 'drizzle-orm';
import {
	pgTable,
	pgEnum,
	serial,
	integer,
	text,
	date,
	timestamp,
	primaryKey,
	index,
	boolean
} from 'drizzle-orm/pg-core';

export const subscriptionType = pgEnum('subscription_type', ['home', 'home+', 'pro', 'pro+']);
export const productStatus = pgEnum('product_status', ['inactive', 'active', 'archived']);
export const severityType = pgEnum('severity_type', ['minor', 'medium', 'major', 'critical']);
export const logType = pgEnum('log_type', [
	'create_user',
	'update_user',
	'create_product',
	'update_product',
	'create_staff',
	'update_staff',
	'delete_staff',
	'create_subscription',
	'update_subscription',
	'ran_query',
	'changed_password',
	'changed_email'
]);

export const user = pgTable(
	'user',
	{
		id: serial('id').primaryKey(),
		managedBy: text('managed_by')
			.notNull()
			.default('INNOVAID')
			.references(() => group.name),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [index('user_managed_by_idx').on(table.managedBy)]
);

export const subscription = pgTable(
	'subscription',
	{
		licenseKey: serial('license_key').primaryKey(),
		userId: integer('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		customerId: integer('customer_id').notNull(),
		type: subscriptionType('type').notNull().default('home'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
		expiresAt: date('expires_at').notNull(),
		autoRenew: boolean('auto-renew').notNull().default(false)
	},
	(table) => [index('subscription_user_id_idx').on(table.customerId)]
);

export const product = pgTable('product', {
	serialNumber: integer('serial_number').primaryKey(),
	status: productStatus('status').notNull().default('inactive'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const activity = pgTable(
	'activity',
	{
		activity: text('activity').notNull(),
		time: timestamp('time').notNull().defaultNow(),
		seconds: integer('seconds').notNull().default(0),
		managedBy: text('managedBy').notNull().default('INNOVAID')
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
	group: text('group').notNull(),
	severity: severityType('severity').default('minor').notNull(),
	type: logType('type').notNull(),
	message: text('message'),
	createdAt: timestamp('createdAt', { withTimezone: true }).defaultNow().notNull()
});

export const subscriptionToProduct = pgTable(
	'subscription_to_product',
	{
		licenseKey: integer('license_key')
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

export const userRelations = relations(user, ({ many }) => ({
	subscription: many(subscription, {
		relationName: 'userToSubscriptions'
	})
}));

export const subscriptionRelations = relations(subscription, ({ many, one }) => ({
	user: one(user, {
		fields: [subscription.customerId],
		references: [user.id],
		relationName: 'userToSubscriptions'
	}),
	subscriptionToProduct: many(subscriptionToProduct)
}));

export const productRelations = relations(product, ({ many }) => ({
	subscriptionToProduct: many(subscriptionToProduct)
}));

export const subscriptionToProductRelations = relations(subscriptionToProduct, ({ one }) => ({
	subscription: one(subscription),
	product: one(product)
}));

export * from './auth.schema';
