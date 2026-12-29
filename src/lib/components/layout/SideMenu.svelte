<script module lang="ts">
	export interface SideMenuItem {
		id: string;
		name: string;
	}
</script>

<script lang="ts">
	interface SideMenuProps {
		items: SideMenuItem[];
		activeItem: string;
		onItemChange: (id: string) => void;
	}

	let { items, activeItem, onItemChange }: SideMenuProps = $props();
</script>

<div
	class="mb-6 w-full flex-shrink-0 border-b border-line sm:mb-0 sm:w-64 sm:border-r sm:border-b-0"
>
	<div class="sm:sticky sm:top-24">
		<nav class="py-2 sm:pr-2">
			{#each items as item (item.id)}
				<button
					onclick={() => onItemChange(item.id)}
					aria-current={activeItem === item.id ? 'true' : undefined}
					class="w-full px-4 py-2 text-left text-sm transition-colors {activeItem === item.id
						? 'bg-surface-hover font-medium text-fg'
						: 'text-fg-muted hover:bg-surface-hover hover:text-fg'}"
				>
					{item.name}
				</button>
			{/each}
		</nav>
	</div>
</div>
