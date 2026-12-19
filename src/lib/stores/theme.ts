import { createTheme } from '@msvens/mellow-ui';

/** Each visitor's own light/dark choice; follows the OS until they choose. `app.html` applies the
 * same rule before first paint. */
export const theme = createTheme({ default: 'system' });
