import type { FieldSchema, GroupField, ResourceSchema } from '@tinya-code/gas-admin-ui';
import { describe, expect, it } from 'vitest';

import { categoriesSchema } from './categories.schema';
import { combosSchema } from './combos.schema';
import { flyersSchema } from './flyers.schema';
import { gallerySchema } from './gallery.schema';
import { productsSchema } from './products.schema';
import { promotionsSchema } from './promotions.schema';
import { getSchema } from './registry';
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

  // Ambos son `select` SIN opciones estáticas: FilterOptionsService las
  // rellena en runtime desde la fuente de datos (ids reales del back).
  it('products filtra por categoría con una lista desplegable', () => {
    const filter = findFilter(productsSchema, 'category_id');
    expect(filter, 'falta el filtro category_id').toBeDefined();
    expect(filter?.type).toBe('select');
    expect(filter?.options ?? []).toEqual([]);
  });

  it('gallery filtra por categoría con una lista desplegable', () => {
    const filter = findFilter(gallerySchema, 'category');
    expect(filter, 'falta el filtro category').toBeDefined();
    expect(filter?.type).toBe('select');
    expect(filter?.options ?? []).toEqual([]);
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

  it('products separa precio base y rangos por tamaño en la sección pricing según pricing_mode', () => {
    const mode = findField(productsSchema.fields, 'pricing_mode');
    expect(mode?.section).toBe('pricing');
    expect(mode?.default).toBe('single');

    const price = findField(productsSchema.fields, 'price');
    expect(price, 'falta el campo price').toBeDefined();
    expect(price?.section).toBe('pricing');
    expect(price?.visibleWhen).toEqual({
      field: 'pricing_mode',
      operator: 'eq',
      value: 'single',
    });

    for (const key of [
      'price_range_id',
      'price_range_name',
      'units_label_one',
      'units_label_other',
      'price_range_entries',
    ]) {
      const rangeField = findField(productsSchema.fields, key);
      expect(rangeField?.section, `sección de ${key}`).toBe('pricing');
      expect(rangeField?.visibleWhen, `visibleWhen de ${key}`).toEqual({
        field: 'pricing_mode',
        operator: 'eq',
        value: 'range',
      });
    }
  });

  it('las colecciones muestran el Identificador como readonly-text no editable y oculto al crear', () => {
    for (const schema of [
      categoriesSchema,
      productsSchema,
      combosSchema,
      promotionsSchema,
      gallerySchema,
    ]) {
      const idField = findField(schema.fields, 'id');
      expect(idField?.type, `${schema.id}.id`).toBe('readonly-text');
      expect(idField?.hiddenOn, `${schema.id}.id hiddenOn`).toBe('create');
      expect(idField?.readonlyOn, `${schema.id}.id readonlyOn`).toBe('always');
    }
  });

  it('settings declara strict_schedule dentro de la sección hours', () => {
    const strict = findField(settingsSchema.fields, 'strict_schedule');
    expect(strict?.type).toBe('boolean');
    expect(strict?.default).toBe(true);
    expect(strict?.section).toBe('hours');
  });

  it('enlaces ya no vive en el registro del admin (config local en Astro)', () => {
    expect(getSchema('enlaces')).toBeUndefined();
  });

  it('categories soporta block-1..block-7 y no incluye diseño de tarjetas (card)', () => {
    const blockField = findField(categoriesSchema.fields, 'block_id');
    expect(blockField?.type).toBe('select');
    if (blockField?.type === 'select') {
      expect((blockField.options ?? []).map((o) => o.value)).toEqual([
        'block-1',
        'block-2',
        'block-3',
        'block-4',
        'block-5',
        'block-6',
        'block-7',
      ]);
    }
    expect(findField(categoriesSchema.fields, 'card')).toBeUndefined();
    expect(findField(combosSchema.fields, 'card')).toBeUndefined();
    expect(findField(promotionsSchema.fields, 'card')).toBeUndefined();
  });

  it('settings usa whatsapp_contacts internacional sin whatsapp.number y seo reducido', () => {
    const wa = findGroup(settingsSchema.fields, 'whatsapp');
    expect(findField(wa?.fields ?? [], 'number')).toBeUndefined();
    const contacts = findField(settingsSchema.fields, 'whatsapp_contacts');
    expect(contacts?.type).toBe('list');
    if (contacts?.type === 'list') {
      const keys = contacts.itemFields.map((f) => f.key);
      expect(keys).toEqual(
        expect.arrayContaining([
          'id',
          'label',
          'role',
          'country_code',
          'number',
          'is_primary',
          'enabled',
          'message_template',
        ]),
      );
    }
    const seo = findGroup(settingsSchema.fields, 'seo');
    expect((seo?.fields ?? []).map((f) => f.key)).toEqual([
      'site_name',
      'title',
      'description',
      'og_image',
    ]);
  });

  it('los campos de fecha y hora declaran su tipo date/time nativo', () => {
    expect(findField(promotionsSchema.fields, 'valid_until')?.type).toBe('date');
    const hours = findField(settingsSchema.fields, 'business_hours');
    expect(hours?.type).toBe('list');
    if (hours?.type === 'list') {
      expect(findField(hours.itemFields, 'open')?.type).toBe('time');
      expect(findField(hours.itemFields, 'close')?.type).toBe('time');
    }
  });
});
