import type { FieldSchema, GroupField, ResourceSchema } from '@tinya-code/gas-admin-ui';
import { describe, expect, it } from 'vitest';

import { flyersSchema } from './flyers.schema';
import { gallerySchema } from './gallery.schema';
import { productsSchema } from './products.schema';
import { settingsSchema } from './settings.schema';

/** Claves de los filtros declarados en el listado. */
function filterKeys(schema: ResourceSchema): string[] {
  return (schema.filters ?? []).map((filter) => filter.key);
}

/** Busca un campo de primer nivel en un árbol de campos (sólo `group`). */
function findField(fields: readonly FieldSchema[], key: string): FieldSchema | undefined {
  return fields.find((field) => field.key === key);
}

/** El grupo declarado con ese `key`, o `undefined`. */
function findGroup(fields: readonly FieldSchema[], key: string): GroupField | undefined {
  const field = findField(fields, key);
  return field?.type === 'group' ? field : undefined;
}

/** El filtro declarado con ese `key`, o `undefined`. */
function findFilter(schema: ResourceSchema, key: string) {
  return (schema.filters ?? []).find((filter) => filter.key === key);
}

describe('schemas · filtros del listado', () => {
  it('products se puede filtrar por categoría', () => {
    expect(filterKeys(productsSchema)).toContain('category_id');
  });

  it('gallery se puede filtrar por categoría', () => {
    expect(filterKeys(gallerySchema)).toContain('category');
  });

  it('products filtra por categoría con una lista desplegable', () => {
    const filter = findFilter(productsSchema, 'category_id');
    expect(filter, 'falta el filtro category_id').toBeDefined();
    expect(filter?.type).toBe('select');
    expect(filter?.options).toEqual([
      { value: 'cat-pollo-brasa', label: 'POLLO A LA BRASA' },
      { value: 'cat-frituras', label: 'FRITURAS' },
      { value: 'cat-platos-carta', label: 'PLATOS A LA CARTA' },
      { value: 'cat-chaufas', label: 'CHAUFAS' },
      { value: 'cat-bebidas', label: 'BEBIDAS' },
    ]);
  });

  it('gallery filtra por categoría con una lista desplegable', () => {
    const filter = findFilter(gallerySchema, 'category');
    expect(filter, 'falta el filtro category').toBeDefined();
    expect(filter?.type).toBe('select');
    expect(filter?.options).toEqual([
      { value: 'Local', label: 'Local' },
      { value: 'Platos', label: 'Platos' },
      { value: 'Tiktok', label: 'Tiktok' },
    ]);
  });
});

describe('schemas · visibilidad condicional', () => {
  it('flyers sólo muestra la configuración del popup si está habilitado', () => {
    for (const key of ['delay_seconds', 'show_once_per_session']) {
      const field = findField(flyersSchema.fields, key);
      expect(field, `falta el campo ${key}`).toBeDefined();
      expect(field?.visibleWhen, `visibleWhen de ${key}`).toEqual({
        field: 'enabled',
        operator: 'eq',
        value: true,
      });
    }
  });

  it('settings sólo muestra la tarifa si el delivery está habilitado', () => {
    const delivery = findGroup(settingsSchema.fields, 'delivery');
    expect(delivery, 'falta el grupo delivery').toBeDefined();

    const charge = findField(delivery?.fields ?? [], 'charge_delivery');
    expect(charge, 'falta delivery.charge_delivery').toBeDefined();
    expect(charge?.visibleWhen).toEqual({ field: 'enabled', operator: 'eq', value: true });

    const fee = findField(delivery?.fields ?? [], 'fee');
    expect(fee, 'falta delivery.fee').toBeDefined();
    expect(fee?.visibleWhen).toEqual([
      { field: 'enabled', operator: 'eq', value: true },
      { field: 'charge_delivery', operator: 'eq', value: true },
    ]);
  });

  it('products oculta el precio base cuando tiene rangos por tamaño', () => {
    // El back ignora `price` cuando `price_range_entries` tiene filas
    // (public-storefront.js: psBuildPriceRange_ → price: min_price).
    const price = findField(productsSchema.fields, 'price');
    expect(price, 'falta el campo price').toBeDefined();
    expect(price?.visibleWhen).toEqual({
      field: 'price_range_entries',
      operator: 'empty',
    });
  });
});
