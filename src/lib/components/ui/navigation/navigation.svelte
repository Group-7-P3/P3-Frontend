<script lang="ts">
	import * as Sidebar from '$lib/components/ui/sidebar/index.js';
	import * as Tooltip from '$lib/components/ui/tooltip/index.js';
	import NavigationProfile from './navigation-profile.svelte';
	import {
		House,
		Users,
		Package,
		ShieldUser,
		CreditCard,
		Database,
		ScrollText,
		Banknote,
		UserRoundGroup,
		PackageQuestionMark
	} from '@lucide/svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import ThemeSwitcher from '../theme-switcher.svelte';
	import { authClient } from '#lib/client.ts';

	const base = $derived(page.data.base ?? '');
	const session = authClient.useSession();
	const sidebar = Sidebar.useSidebar();
	const isActive = (path: string) => {
		const target = path ? `${base}${path}` : base || '/';
		return (
			page.url.pathname === target || (path !== '' && page.url.pathname.startsWith(`${target}/`))
		);
	};
</script>

<Sidebar.Root collapsible="icon">
	<!-- <Sidebar.Header /> -->
	<Sidebar.Content>
		<Sidebar.Group>
			<Sidebar.Menu>
				<!-- Dashboard Page Link -->
				<Sidebar.MenuItem>
					<Tooltip.Root>
						<Tooltip.Trigger>
							{#snippet child({ props: tooltipProps })}
								<div {...tooltipProps}>
									<Sidebar.MenuButton isActive={isActive('')}>
										{#snippet child({ props })}
											<a href={resolve(base)} {...props}>
												<House />
												<span>Dashboard</span>
											</a>
										{/snippet}
									</Sidebar.MenuButton>
								</div>
							{/snippet}
						</Tooltip.Trigger>
						<Tooltip.Content side="right" hidden={sidebar.state !== 'collapsed'}>
							<p>Dashboard</p>
						</Tooltip.Content>
					</Tooltip.Root>
				</Sidebar.MenuItem>

				<!-- Users Page Link -->
				<Sidebar.MenuItem>
					<Tooltip.Root>
						<Tooltip.Trigger>
							{#snippet child({ props: tooltipProps })}
								<div {...tooltipProps}>
									<Sidebar.MenuButton isActive={isActive('/users')}>
										{#snippet child({ props })}
											<a href={resolve(`${base}/users`)} {...props}>
												<Users />
												<span>End Users</span>
											</a>
										{/snippet}
									</Sidebar.MenuButton>
								</div>
							{/snippet}
						</Tooltip.Trigger>
						<Tooltip.Content side="right" hidden={sidebar.state !== 'collapsed'}>
							<p>End Users</p>
						</Tooltip.Content>
					</Tooltip.Root>
				</Sidebar.MenuItem>

				<!-- Subscriptions Page Link -->
				<Sidebar.MenuItem>
					<Tooltip.Root>
						<Tooltip.Trigger>
							{#snippet child({ props: tooltipProps })}
								<div {...tooltipProps}>
									<Sidebar.MenuButton isActive={isActive('/subscriptions')}>
										{#snippet child({ props })}
											<a href={resolve(`${base}/subscriptions`)} {...props}>
												<CreditCard />
												<span>Subscriptions</span>
											</a>
										{/snippet}
									</Sidebar.MenuButton>
								</div>
							{/snippet}
						</Tooltip.Trigger>
						<Tooltip.Content side="right" hidden={sidebar.state !== 'collapsed'}>
							<p>Subscriptions</p>
						</Tooltip.Content>
					</Tooltip.Root>
				</Sidebar.MenuItem>

				<!-- Products Page Link -->
				<Sidebar.MenuItem>
					<Tooltip.Root>
						<Tooltip.Trigger>
							{#snippet child({ props: tooltipProps })}
								<div {...tooltipProps}>
									<Sidebar.MenuButton isActive={isActive('/products')}>
										{#snippet child({ props })}
											<a href={resolve(`${base}/products`)} {...props}>
												<Package />
												<span>Products</span>
											</a>
										{/snippet}
									</Sidebar.MenuButton>
								</div>
							{/snippet}
						</Tooltip.Trigger>
						<Tooltip.Content side="right" hidden={sidebar.state !== 'collapsed'}>
							<p>Products</p>
						</Tooltip.Content>
					</Tooltip.Root>
				</Sidebar.MenuItem>

				{#if $session.data?.user.role === 'owner' || $session.data?.user.role === 'admin'}
					<!-- Staff Page Link -->
					<Sidebar.MenuItem>
						<Tooltip.Root>
							<Tooltip.Trigger>
								{#snippet child({ props: tooltipProps })}
									<div {...tooltipProps}>
										<Sidebar.MenuButton isActive={isActive('/staff')}>
											{#snippet child({ props })}
												<a href={resolve(`${base}/staff`)} {...props}>
													<ShieldUser />
													<span>Staff</span>
												</a>
											{/snippet}
										</Sidebar.MenuButton>
									</div>
								{/snippet}
							</Tooltip.Trigger>
							<Tooltip.Content side="right" hidden={sidebar.state !== 'collapsed'}>
								<p>Staff</p>
							</Tooltip.Content>
						</Tooltip.Root>
					</Sidebar.MenuItem>

					<!-- Logs Page Link -->
					<Sidebar.MenuItem>
						<Tooltip.Root>
							<Tooltip.Trigger>
								{#snippet child({ props: tooltipProps })}
									<div {...tooltipProps}>
										<Sidebar.MenuButton isActive={isActive('/logs')}>
											{#snippet child({ props })}
												<a href={resolve(`${base}/logs`)} {...props}>
													<ScrollText />
													<span>Logs</span>
												</a>
											{/snippet}
										</Sidebar.MenuButton>
									</div>
								{/snippet}
							</Tooltip.Trigger>
							<Tooltip.Content side="right" hidden={sidebar.state !== 'collapsed'}>
								<p>Logs</p>
							</Tooltip.Content>
						</Tooltip.Root>
					</Sidebar.MenuItem>

					<!-- Invoicing Page Link -->
					<Sidebar.MenuItem>
						<Tooltip.Root>
							<Tooltip.Trigger>
								{#snippet child({ props: tooltipProps })}
									<div {...tooltipProps}>
										<Sidebar.MenuButton isActive={isActive('/invoicing')}>
											{#snippet child({ props })}
												<a href={resolve(`${base}/invoicing`)} {...props}>
													<Banknote />
													<span>Invoicing</span>
												</a>
											{/snippet}
										</Sidebar.MenuButton>
									</div>
								{/snippet}
							</Tooltip.Trigger>
							<Tooltip.Content side="right" hidden={sidebar.state !== 'collapsed'}>
								<p>Invoicing</p>
							</Tooltip.Content>
						</Tooltip.Root>
					</Sidebar.MenuItem>
				{/if}

				{#if $session.data?.user?.role === 'owner'}
					<!-- Distributor grous Page Link -->
					<Sidebar.MenuItem>
						<Tooltip.Root>
							<Tooltip.Trigger>
								{#snippet child({ props: tooltipProps })}
									<div {...tooltipProps}>
										<Sidebar.MenuButton isActive={isActive('/product-types')}>
											{#snippet child({ props })}
												<a href={resolve(`${base}/product-types`)} {...props}>
													<PackageQuestionMark />
													<span>Product Types</span>
												</a>
											{/snippet}
										</Sidebar.MenuButton>
									</div>
								{/snippet}
							</Tooltip.Trigger>
							<Tooltip.Content side="right" hidden={sidebar.state !== 'collapsed'}>
								<p>Product Types</p>
							</Tooltip.Content>
						</Tooltip.Root>
					</Sidebar.MenuItem>

					<!-- Product Type Page Link -->
					<Sidebar.MenuItem>
						<Tooltip.Root>
							<Tooltip.Trigger>
								{#snippet child({ props: tooltipProps })}
									<div {...tooltipProps}>
										<Sidebar.MenuButton isActive={isActive('/distributor-groups')}>
											{#snippet child({ props })}
												<a href={resolve(`${base}/distributor-groups`)} {...props}>
													<UserRoundGroup />
													<span>Distributor Groups</span>
												</a>
											{/snippet}
										</Sidebar.MenuButton>
									</div>
								{/snippet}
							</Tooltip.Trigger>
							<Tooltip.Content side="right" hidden={sidebar.state !== 'collapsed'}>
								<p>Distributor Groups</p>
							</Tooltip.Content>
						</Tooltip.Root>
					</Sidebar.MenuItem>

					<!-- SQL Page Link -->
					<Sidebar.MenuItem>
						<Tooltip.Root>
							<Tooltip.Trigger>
								{#snippet child({ props: tooltipProps })}
									<div {...tooltipProps}>
										<Sidebar.MenuButton isActive={isActive('/database')}>
											{#snippet child({ props })}
												<a href={resolve(`${base}/database`)} {...props}>
													<Database />
													<span>Database</span>
												</a>
											{/snippet}
										</Sidebar.MenuButton>
									</div>
								{/snippet}
							</Tooltip.Trigger>
							<Tooltip.Content side="right" hidden={sidebar.state !== 'collapsed'}>
								<p>Database</p>
							</Tooltip.Content>
						</Tooltip.Root>
					</Sidebar.MenuItem>
				{/if}
			</Sidebar.Menu>
		</Sidebar.Group>
	</Sidebar.Content>
	<Sidebar.Footer>
		<Sidebar.Menu>
			<ThemeSwitcher />
			<NavigationProfile />
		</Sidebar.Menu>
	</Sidebar.Footer>
</Sidebar.Root>
