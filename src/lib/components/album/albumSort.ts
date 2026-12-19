import { PhotoOrder } from '$lib/api/types';
import type { SelectOption } from '@msvens/mellow-ui';

// Display order matches the React app: None, Original Date, Upload Date, Manual —
// deliberately not numeric order (UploadDate = 1, OriginalDate = 2).
export const SORT_OPTIONS: SelectOption<PhotoOrder>[] = [
	{ value: PhotoOrder.None, label: 'None' },
	{ value: PhotoOrder.OriginalDate, label: 'Original Date' },
	{ value: PhotoOrder.UploadDate, label: 'Upload Date' },
	{ value: PhotoOrder.ManualOrder, label: 'Manual' }
];
