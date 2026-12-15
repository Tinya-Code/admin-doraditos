import type { ResourceSchema } from '@tinya-code/gas-admin-ui';

import { categoriesSchema } from './categories.schema';
import { combosSchema } from './combos.schema';
import { dashboardSchema } from './dashboard.schema';
import { enlacesSchema } from './enlaces.schema';
import { flyersSchema } from './flyers.schema';
import { gallerySchema } from './gallery.schema';
import { landingSchema } from './landing.schema';
import { productsSchema } from './products.schema';
import { promotionsSchema } from './promotions.schema';
import { settingsSchema } from './settings.schema';
import { themeSchema } from './theme.schema';

export { authSchema } from './auth.schema';

export const schemas: readonly ResourceSchema[] = [
  dashboardSchema,
  categoriesSchema,
  productsSchema,
  combosSchema,
  promotionsSchema,
  gallerySchema,
  flyersSchema,
  landingSchema,
  enlacesSchema,
  themeSchema,
  settingsSchema,
];

export function getSchema(id: string): ResourceSchema | undefined {
  return schemas.find((schema) => schema.id === id);
}

export function allSchemas(): readonly ResourceSchema[] {
  return schemas;
}
