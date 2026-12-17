import { Injectable, effect, inject } from '@angular/core';
import {
  AuthService,
  DataSourceService,
  type ListFilter,
  type RelationField,
  type ResourceSchema,
  type SelectOption,
} from '@tinya-code/gas-admin-ui';

import { schemas } from './registry';

/**
 * Rellena en runtime los filtros `select` que no declaran opciones.
 *
 * El listado no puede derivarlas de sus propias filas (`ListFilter.options`
 * es un array estático en `@tinya-code/gas-admin-ui`), así que este servicio
 * las pide a la MISMA fuente con caché que usa el campo relación del
 * formulario:
 *
 * - campo `relation` → filas de `field.source` (ids reales + etiquetas);
 * - cualquier otro campo → valores distintos de esa columna en su recurso.
 *
 * Corre una vez por sesión, apenas hay autenticación, y respeta las opciones
 * estáticas declaradas en el schema: esas se usan tal cual están.
 */
@Injectable({ providedIn: 'root' })
export class FilterOptionsService {
  private readonly auth = inject(AuthService);
  private readonly dataSource = inject(DataSourceService);
  private readonly filled = new Set<string>();

  constructor() {
    effect(() => {
      if (!this.auth.isAuthenticated()) return;
      void this.fillSelectFilters();
    });
  }

  /**
   * Completa los filtros `select` sin opciones de `targets`
   * (por defecto, el registry completo).
   */
  async fillSelectFilters(targets: readonly ResourceSchema[] = schemas): Promise<void> {
    for (const schema of targets) {
      for (const filter of schema.filters ?? []) {
        if (filter.type !== 'select' || (filter.options?.length ?? 0) > 0) continue;
        await this.fillFilter(schema, filter);
      }
    }
  }

  private async fillFilter(schema: ResourceSchema, filter: ListFilter): Promise<void> {
    const id = `${schema.id}/${filter.key}`;
    if (this.filled.has(id)) return;

    const field = schema.fields.find((candidate) => candidate.key === filter.key);
    const relation = field?.type === 'relation' ? field : null;
    const source = relation
      ? relation.source
      : { resource: schema.id, valueField: filter.key, labelField: filter.key };

    try {
      const rows = await this.dataSource.rows(source);
      const options = relation
        ? relationOptions(rows, relation, schema)
        : distinctOptions(rows, filter.key);
      if (options.length === 0) return;
      filter.options = options;
      this.filled.add(id);
    } catch {
      // Sin sesión o sin red el listado también falla: el filtro queda sin
      // opciones y se completa en el próximo cambio de sesión.
    }
  }
}

/** Opciones de un campo relación: valor = clave destino, etiqueta = rótulo. */
function relationOptions(
  rows: readonly Record<string, unknown>[],
  relation: RelationField,
  schema: ResourceSchema,
): SelectOption[] {
  const valueKey = relation.source.valueField ?? schema.keyField;
  const labelKey = relation.source.labelField ?? schema.titleField ?? valueKey;
  return collect(rows, (row) => ({
    value: String(row[valueKey] ?? '').trim(),
    label: String(row[labelKey] ?? '').trim(),
  }));
}

/** Opciones de un campo simple: valores distintos de esa columna. */
function distinctOptions(rows: readonly Record<string, unknown>[], key: string): SelectOption[] {
  return collect(rows, (row) => {
    const value = String(row[key] ?? '').trim();
    return { value, label: value };
  });
}

/** Mapea filas a opciones descartando vacías y duplicados por valor. */
function collect(
  rows: readonly Record<string, unknown>[],
  toOption: (row: Record<string, unknown>) => SelectOption,
): SelectOption[] {
  const seen = new Set<string>();
  const options: SelectOption[] = [];
  for (const row of rows) {
    const option = toOption(row);
    if (!option.value || seen.has(option.value)) continue;
    seen.add(option.value);
    options.push({ value: option.value, label: option.label || option.value });
  }
  return options;
}
