import {
  LucideImages,
  LucideLayoutDashboard,
  LucideLink,
  LucideMegaphone,
  LucidePackage,
  LucidePercent,
  LucideSettings,
  LucideTags,
  LucideUtensilsCrossed,
} from '@lucide/angular';
import type { ResourceSchema } from '@tinya-code/gas-admin-ui';

import { categoriesSchema } from './categories.schema';
import { combosSchema } from './combos.schema';
import { dashboardSchema } from './dashboard.schema';
import { enlacesSchema } from './enlaces.schema';
import { flyersSchema } from './flyers.schema';
import { gallerySchema } from './gallery.schema';
import { productsSchema } from './products.schema';
import { promotionsSchema } from './promotions.schema';
import { settingsSchema } from './settings.schema';

export { authSchema } from './auth.schema';

// Los iconos se adjuntan acá para que los archivos *.schema.ts sigan siendo
// datos puros que Node puede importar directamente en `gas:validate:front`
// (`contract-check.mjs`), sin pasar por el compilador JIT de Angular.
export const schemas: readonly ResourceSchema[] = [
  { ...dashboardSchema, icon: LucideLayoutDashboard },
  { ...categoriesSchema, icon: LucideTags },
  { ...productsSchema, icon: LucideUtensilsCrossed },
  { ...combosSchema, icon: LucidePackage },
  { ...promotionsSchema, icon: LucidePercent },
  { ...gallerySchema, icon: LucideImages },
  { ...flyersSchema, icon: LucideMegaphone },
  { ...enlacesSchema, icon: LucideLink },
  { ...settingsSchema, icon: LucideSettings },
];

export function getSchema(id: string): ResourceSchema | undefined {
  return schemas.find((schema) => schema.id === id);
}

export function allSchemas(): readonly ResourceSchema[] {
  return schemas;
}
