export type Role = 'owner' | 'admin' | 'supporter';
export type LogSeverity = 'minor' | 'medium' | 'major' | 'critical';
export type LogType =
	| 'create_user'
	| 'update_user'
	| 'update_product'
	| 'create_staff'
	| 'update_staff'
	| 'create_subscription'
	| 'update_subscription'
	| 'ran_query'
	| 'changed_password'
	| 'changed_email'
	| 'create_product_group';
export type ProductStatus = 'inactive' | 'active' | 'archived';
export type SubscriptionType = 'home' | 'home+' | 'pro' | 'pro+';
export type InvoiceStatusType = 'none' | 'sent' | 'paid';
export const roles = ['owner', 'admin', 'supporter'] as const;
export const severityTypes = ['minor', 'medium', 'major', 'critical'] as const;
export const logTypes = [
	'create_user',
	'update_user',
	'update_product',
	'create_staff',
	'update_staff',
	'create_subscription',
	'update_subscription',
	'ran_query',
	'changed_password',
	'changed_email',
	'create_product_group'
] as const;
export const severityByType: Record<LogType, LogSeverity> = {
	create_user: 'minor',
	update_user: 'minor',
	update_product: 'medium',
	create_subscription: 'medium',
	update_subscription: 'medium',
	update_staff: 'medium',
	create_staff: 'major',
	changed_email: 'major',
	changed_password: 'major',
	ran_query: 'major',
	create_product_group: 'critical'
};
export const productStatusTypes = ['inactive', 'active', 'archived'] as const;
export const subscriptionTypes = ['home', 'home+', 'pro', 'pro+'] as const;
export const invoiceStatusTypes = ['none', 'sent', 'paid'] as const;
