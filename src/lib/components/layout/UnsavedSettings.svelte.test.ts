import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/svelte';
import { userService } from '$lib/api/services';
import { AppState, defaultUser } from '$lib/stores/app.svelte';
import { renderWithApp } from '$lib/test-utils';
import type { User } from '$lib/api/types';
import UnsavedSettings from './UnsavedSettings.svelte';

vi.mock('$lib/api/services', () => ({
	userService: { updateUserConfig: vi.fn() }
}));

const bar = () => screen.queryByRole('region', { name: 'Unsaved settings' });

describe('UnsavedSettings', () => {
	let state: AppState;

	beforeEach(() => {
		vi.mocked(userService.updateUserConfig).mockReset().mockResolvedValue(defaultUser);
		vi.spyOn(console, 'error').mockImplementation(() => {});
		state = new AppState();
		state.isUser = true;
	});

	it('shows only while something is being tried out', async () => {
		renderWithApp(UnsavedSettings, { state });
		expect(bar()).toBeNull();

		state.tryOut({ photoGridCols: 7 });
		await vi.waitFor(() => expect(bar()).toBeInTheDocument());

		await fireEvent.click(screen.getByRole('button', { name: 'DISCARD' }));
		expect(bar()).toBeNull();
		expect(state.uxConfig.photoGridCols).toBe(3);
	});

	it('saves, says so and goes away', async () => {
		state.tryOut({ photoGridCols: 7 });
		const { toast } = renderWithApp(UnsavedSettings, { state });

		let finish!: (user: User) => void;
		vi.mocked(userService.updateUserConfig).mockReturnValue(new Promise((r) => (finish = r)));
		await fireEvent.click(screen.getByRole('button', { name: 'SAVE' }));
		expect(screen.getByRole('button', { name: 'SAVING...' })).toBeDisabled();
		finish(defaultUser);

		await vi.waitFor(() => expect(bar()).toBeNull());
		expect(toast.items[0]).toMatchObject({
			severity: 'success',
			message: 'Configuration saved successfully'
		});
	});

	it('stays when saving fails', async () => {
		vi.mocked(userService.updateUserConfig).mockRejectedValue(new Error('nope'));
		state.tryOut({ photoGridCols: 7 });
		const { toast } = renderWithApp(UnsavedSettings, { state });

		await fireEvent.click(screen.getByRole('button', { name: 'SAVE' }));

		await vi.waitFor(() => expect(toast.items).toHaveLength(1));
		expect(toast.items[0]).toMatchObject({
			severity: 'error',
			message: 'Failed to save configuration'
		});
		expect(bar()).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'SAVE' })).toBeEnabled();
	});
});
