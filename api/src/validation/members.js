import { z } from 'zod';
import { positiveId } from './fields.js';

/** `/api/me/favorites/{productId}` (US-11). */
export const favoriteParams = z.strictObject({ productId: positiveId });
