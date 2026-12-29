<script lang="ts">
	import { onMount } from 'svelte';
	import { Icon, CheckCircle, Clock, Trash } from 'svelte-hero-icons';
	import {
		ConfirmDialog,
		IconButton,
		Notice,
		Select,
		type SelectOption,
		toast
	} from '@msvens/mellow-ui';
	import { guestsService } from '$lib/api/services';
	import { ApiError } from '$lib/api/client';
	import type { Guest } from '$lib/api/types';
	import GuestAvatar from '$lib/components/guest/GuestAvatar.svelte';

	const FILTER_OPTIONS: SelectOption<string>[] = [
		{ value: 'all', label: 'All guests' },
		{ value: 'verified', label: 'Verified' },
		{ value: 'pending', label: 'Pending' }
	];

	let guests = $state<Guest[]>([]);
	let loading = $state(true);
	let error = $state('');
	let filter = $state('all');
	let pendingDelete = $state<Guest | undefined>();

	let verifiedCount = $derived(guests.filter((g) => g.verified).length);
	let shown = $derived(
		filter === 'all' ? guests : guests.filter((g) => g.verified === (filter === 'verified'))
	);

	onMount(async () => {
		try {
			// Owner-only endpoint; the account shell already gates on `app.isUser`.
			guests = await guestsService.getGuests();
		} catch (e) {
			console.error('Error fetching guests:', e);
			error = e instanceof Error ? e.message : 'Failed to load guests';
		} finally {
			loading = false;
		}
	});

	// ConfirmDialog stays open while this runs, and also after a failure, as it is rethrown.
	async function confirmDelete() {
		const target = pendingDelete;
		if (!target) return;
		try {
			await guestsService.deleteGuest(target.guestId);
			// Drop the row locally: the count header and filter are derived from `guests`, so
			// they correct themselves without a refetch or a loading flash.
			guests = guests.filter((g) => g.guestId !== target.guestId);
			pendingDelete = undefined;
			toast.success(`Deleted ${target.name}`);
		} catch (e) {
			toast.error(e instanceof ApiError ? e.message : 'Failed to delete guest');
			throw e;
		}
	}

	const formatDate = (t: string) =>
		new Date(t).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

	// The backend stamps `verifyTime` at signup and overwrites it on verification, so the same
	// field reads as "signed up" for a pending guest and "verified" for a verified one.
	const dateLabel = (guest: Guest) =>
		`${guest.verified ? 'Verified' : 'Signed up'} ${formatDate(guest.verifyTime)}`;
</script>

<div class="space-y-4">
	<h1 class="mb-4 text-2xl font-light">Guests</h1>

	{#if loading}
		<Notice variant="line" class="py-8">Loading…</Notice>
	{:else if error}
		<p class="text-sm text-danger-text">{error}</p>
	{:else if guests.length === 0}
		<p class="text-sm text-fg-muted">No guests yet.</p>
	{:else}
		<div class="flex flex-wrap items-center justify-between gap-4">
			<p class="text-sm text-fg-muted">
				{guests.length}
				{guests.length === 1 ? 'guest' : 'guests'} · {verifiedCount} verified{filter !== 'all'
					? ` · showing ${shown.length}`
					: ''}
			</p>
			<Select bind:value={filter} options={FILTER_OPTIONS} aria-label="Show" class="w-fit" />
		</div>

		{#if shown.length === 0}
			<p class="text-sm text-fg-muted">No matching guests.</p>
		{:else}
			<ul class="divide-y divide-line">
				{#each shown as guest (guest.guestId)}
					<li class="flex items-start gap-3 py-3">
						<!-- Fixed box: GuestAvatar renders nothing when the guest has no avatar. -->
						<div class="h-10 w-10 flex-shrink-0">
							<GuestAvatar
								guestId={guest.guestId}
								avatar={guest.avatar}
								name={guest.name}
								size={48}
								class="h-10 w-10"
							/>
						</div>
						<div class="min-w-0 flex-1">
							<div class="flex flex-wrap items-center gap-x-2">
								<span class="text-sm font-medium text-fg">{guest.name}</span>
								{#if guest.verified}
									<span class="inline-flex items-center gap-1 text-xs text-success-text">
										<Icon src={CheckCircle} class="h-4 w-4" />Verified
									</span>
								{:else}
									<span class="inline-flex items-center gap-1 text-xs text-fg-muted">
										<Icon src={Clock} class="h-4 w-4" />Pending
									</span>
								{/if}
							</div>
							{#if guest.fullName}
								<div class="text-sm text-fg-muted">{guest.fullName}</div>
							{/if}
							<div class="text-sm break-all text-fg-muted">{guest.email}</div>
							<div class="text-xs text-fg-muted">{dateLabel(guest)}</div>
						</div>
						<IconButton
							icon={Trash}
							size="small"
							title="Delete guest"
							onclick={() => (pendingDelete = guest)}
						/>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</div>

<ConfirmDialog
	open={pendingDelete !== undefined}
	title={pendingDelete ? `Delete guest "${pendingDelete.name}"?` : ''}
	confirmLabel="DELETE"
	busyLabel="DELETING..."
	cancelLabel="CANCEL"
	color="error"
	onconfirm={confirmDelete}
	oncancel={() => (pendingDelete = undefined)}
>
	<p class="text-sm text-fg">
		This removes {pendingDelete?.name} along with all their comments and likes. It cannot be undone.
	</p>
</ConfirmDialog>
