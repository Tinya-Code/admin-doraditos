import { TestBed } from '@angular/core/testing';
import {
  AuthService,
  DataSourceService,
  type ResourceSchema,
} from '@tinya-code/gas-admin-ui';
import { describe, expect, it, vi } from 'vitest';

import { FilterOptionsService } from './filter-options.service';
import { gallerySchema } from './gallery.schema';
import { productsSchema } from './products.schema';

/** Filas devueltas por la fuente `categories` en los tests. */
const CATEGORY_ROWS = [
  { id: 'cat-generated-1', name: 'POLLO A LA BRASA' },
  { id: 'cat-generated-2', name: 'FRITURAS' },
];

/**
 * Servicio con fakes: la sesión nunca está activa (el `effect` del
 * constructor no dispara nada) y `rows` responde según el recurso pedido.
 */
function setupService(rowsByResource: Record<string, Record<string, unknown>[]>) {
  const rows = vi.fn(async (source: { resource: string }) => rowsByResource[source.resource] ?? []);
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: { isAuthenticated: () => false } },
      { provide: DataSourceService, useValue: { rows } },
    ],
  });
  return { service: TestBed.inject(FilterOptionsService), rows };
}

/** Clona un schema del registry y le deja el filtro `key` sin opciones. */
function schemaWithoutOptions(schema: ResourceSchema, key: string): ResourceSchema {
  const clone: ResourceSchema = structuredClone(schema);
  clone.filters = (clone.filters ?? []).map((filter) =>
    filter.key === key ? { ...filter, options: undefined } : filter,
  );
  return clone;
}

describe('FilterOptionsService · filtros select sin opciones', () => {
  it('rellena un campo relación desde su fuente (ids reales + etiquetas)', async () => {
    const { service, rows } = setupService({ categories: CATEGORY_ROWS });
    const schema = schemaWithoutOptions(productsSchema, 'category_id');

    await service.fillSelectFilters([schema]);

    expect(rows).toHaveBeenCalledWith({
      resource: 'categories',
      valueField: 'id',
      labelField: 'name',
    });
    expect(schema.filters?.find((filter) => filter.key === 'category_id')?.options).toEqual([
      { value: 'cat-generated-1', label: 'POLLO A LA BRASA' },
      { value: 'cat-generated-2', label: 'FRITURAS' },
    ]);
  });

  it('toma los valores distintos de un campo de texto desde su propio recurso', async () => {
    const { service, rows } = setupService({
      gallery: [
        { id: 'g1', category: 'Local' },
        { id: 'g2', category: 'Platos' },
        { id: 'g3', category: 'Local' },
      ],
    });
    const schema = schemaWithoutOptions(gallerySchema, 'category');

    await service.fillSelectFilters([schema]);

    expect(rows).toHaveBeenCalledWith({
      resource: 'gallery',
      valueField: 'category',
      labelField: 'category',
    });
    expect(schema.filters?.find((filter) => filter.key === 'category')?.options).toEqual([
      { value: 'Local', label: 'Local' },
      { value: 'Platos', label: 'Platos' },
    ]);
  });

  it('respeta las opciones estáticas declaradas y no pide filas', async () => {
    const { service, rows } = setupService({});
    const schema = structuredClone(productsSchema);
    // Un `select` que ya declara opciones estáticas no debe tocar la fuente.
    schema.filters = [{ key: 'is_recommended', label: 'Recomendado', type: 'select', options: [{ value: 'yes', label: 'Sí' }] }];

    await service.fillSelectFilters([schema]);

    expect(rows).not.toHaveBeenCalled();
    expect(schema.filters[0]?.options).toEqual([{ value: 'yes', label: 'Sí' }]);
  });

  it('deja el filtro sin opciones si la fuente falla, sin lanzar', async () => {
    const rows = vi.fn().mockRejectedValue(new Error('AUTH_REQUIRED'));
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { isAuthenticated: () => false } },
        { provide: DataSourceService, useValue: { rows } },
      ],
    });
    const service = TestBed.inject(FilterOptionsService);
    const schema = schemaWithoutOptions(productsSchema, 'category_id');

    await expect(service.fillSelectFilters([schema])).resolves.toBeUndefined();

    expect(schema.filters?.find((filter) => filter.key === 'category_id')?.options).toBeUndefined();
  });
});
