# API — contrato de endpoints (OpenAPI-lite)

> **Documento generado** por `scripts/api-doc.mjs` a partir de
> `api/schema/endpoints/*.js`. No editar a mano: `gas-admin doc` lo
> regenera y `npm run api:check` lo marca ROJO si no coincide con el
> registro.

> Guía de flujo público de retiro: `doc/integracion-autorizacion-publica.md`.

## Envelope (contrato para el front)

Apps Script no expone cabeceras: todo viaja en el cuerpo de un `POST`
(`Content-Type: text/plain`, sin preflight — ver `doc/baseapi.md` §2).
El `token` va en el envelope para rutas protegidas y se omite en rutas `public`; no se envía en una cabecera ni en la URL. `path` es la ruta lógica, no la URL del web app. Las query strings se descartan: envía filtros en `payload`.

```json
{ "token": "<token de sesión>", "method": "GET", "path": "/admin/orders", "payload": {} }
```

La respuesta exitosa es el JSON plano del handler (no se envuelve en `data`). Para errores, inspecciona `body.error` aunque `response.status` sea 200; usa `error.status` como estado funcional y, si existe, `error.code` para distinguir el caso. En validación, procesa todos los elementos de `error.errors` usando su `path`.

```json
{
  "error": {
    "status": 422,
    "message": "Errores de validación",
    "errors": [{ "path": "pin", "message": "...", "code": "VALIDATION_*" }]
  }
}
```

En producción, `output` es documentación del contrato; sólo se valida en modo dev. Una respuesta puede añadir `meta.renewedToken` cuando se renueva una sesión.

| Código de aplicación | Cuándo                                                                                                                      | Forma                                                                                                   |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **HTTP 200**         | Apps Script devuelve éxito y errores de aplicación con HTTP 200; el estado funcional está en el JSON.                       | JSON plano en éxito; `{ error: { status, message, code?, errors? } }` en error.                         |
| **400**              | JSON/envelope inválido, método o payload mal formados, o clave de ruta inválida.                                            | `{ error: { status, message } }`                                                                        |
| **401**              | Sesión no válida o rechazo de credenciales/PIN.                                                                             | `{ error: { status, message, code? } }`                                                                 |
| **403**              | Acceso insuficiente o la operación no está permitida para el estado actual.                                                 | `{ error: { status, message } }`                                                                        |
| **404**              | Ruta, recurso o registro inexistente; algunos endpoints ocultan recursos no disponibles con este estado.                    | `{ error: { status, message } }`                                                                        |
| **409**              | Conflicto de estado, como un PIN ya utilizado.                                                                              | `{ error: { status, message } }`                                                                        |
| **410**              | Recurso temporal vencido, como un PIN expirado.                                                                             | `{ error: { status, message } }`                                                                        |
| **413**              | Expansión `hasMany` supera el límite por padre declarado en el schema.                                                      | `{ error: { status, message } }`                                                                        |
| **422**              | El `input` declarado rechaza la petición. Se valida **antes** del handler: el handler no corre.                             | `{ error: { status, message, errors: [{ path, message, code }] } }`                                     |
| **429**              | Límite de peticiones o intentos excedido.                                                                                   | `{ error: { status, message, code? } }`                                                                 |
| **500**              | Error interno; en dev también si la salida incumple `output` (en producción ese chequeo de contrato no frena la respuesta). | `{ error: { status, message: "Salida fuera de contrato en <ruta>: <campo> …" } }` para salida inválida. |
| **503**              | Dependencia o configuración temporalmente no disponible.                                                                    | `{ error: { status, message } }`                                                                        |

Los `code` de un 422 son `VALIDATION_*` y comparten vocabulario con
`src/app/core/registry/field-validators.ts` (check 11 de contract-check).

## Listados de recurso (`GET /admin/<recurso>`, R6.4)

Las rutas CRUD de recurso **no** salen de `REGISTRY.endpoints` (no tienen
`handler` propio): las arma el motor desde el recurso. Éste es el contrato
que comparten todas las de listado.

### Entrada de paginación — mutuamente excluyente

| Clave    | Forma                       | Cuándo se usa                                |
| -------- | --------------------------- | -------------------------------------------- |
| `page`   | `{ size: ≥1, offset?: ≥0 }` | primera página, por posición                 |
| `cursor` | `<nextCursor>`              | continuación: el token de la página anterior |

Las dos a la vez, un `size`/`offset` no entero, una clave fuera de
`size`/`offset` o un cursor corrupto ⇒ **422** con `errors[]`. Se valida
**antes** de leer la hoja.

### Salida — sobre estándar

Cuando la operación declara `shape.envelope: 'list'`, la respuesta es
SIEMPRE ésta, con y sin página pedida:

```json
{ "items": [ … ], "nextCursor": "eyJ2IjoxLCJvIjoyfQ", "total": 128 }
```

| Clave        | Significado                                                   |
| ------------ | ------------------------------------------------------------- |
| `items`      | la página pedida; sin paginar, la lista entera                |
| `nextCursor` | token **opaco** para la página siguiente; `null` en la última |
| `total`      | filas que coinciden con el filtro/vista **antes** del corte   |

Sin `envelope: 'list'` no hay dónde devolver el cursor, así que **pedir
página a ese listado responde 422** en vez de cortar en silencio; lo
mismo con una vista `aggregate` (devuelve UNA fila de resultado). Los
`code` de éstos y de la paginación son `VALIDATION_PAGE`,
`VALIDATION_PAGE_SIZE`, `VALIDATION_PAGE_OFFSET`, `VALIDATION_CURSOR` y
`VALIDATION_PAGINATION`, con `path` relativo al payload.

## Recursos (CRUD por recurso)

> **Generado** de `api/schema/resources/*.js` (este bloque no se edita a
> mano). Las rutas salen de la misma proyección que sirve
> `GET /admin/schema`: una operación apagada no aparece acá porque
> responde 405. Los campos `secret` jamás se nombran.

| #   | Recurso                     | keyField | Operaciones                                 | Acceso (write) |
| --- | --------------------------- | -------- | ------------------------------------------- | -------------- |
| 1   | [`categories`](#categories) | `id`     | `create`, `get`, `list`, `remove`, `update` | `admin`        |
| 2   | [`combos`](#combos)         | `id`     | `create`, `get`, `list`, `remove`, `update` | `admin`        |
| 3   | [`dashboard`](#dashboard)   | `id`     |                                             | `admin`        |
| 4   | [`enlaces`](#enlaces)       | `key`    | `get`, `update`                             | `admin`        |
| 5   | [`flyers`](#flyers)         | `key`    | `get`, `update`                             | `admin`        |
| 6   | [`gallery`](#gallery)       | `id`     | `create`, `get`, `list`, `remove`, `update` | `admin`        |
| 7   | [`landing`](#landing)       | `key`    | `get`, `update`                             | `admin`        |
| 8   | [`products`](#products)     | `id`     | `create`, `get`, `list`, `remove`, `update` | `admin`        |
| 9   | [`promotions`](#promotions) | `id`     | `create`, `get`, `list`, `remove`, `update` | `admin`        |
| 10  | [`settings`](#settings)     | `key`    | `get`, `update`                             | `admin`        |
| 11  | [`theme`](#theme)           | `key`    | `get`, `update`                             | `admin`        |

### `categories`

titleField: `name` · kind: `collection` · sheet: `categories` · keyField: `id` · activeField: `active` · ordering: positioned

**Operaciones**

| Método | Path                      | Notas                    |
| ------ | ------------------------- | ------------------------ |
| GET    | `/admin/categories`       | —                        |
| GET    | `/admin/categories/{key}` | —                        |
| POST   | `/admin/categories`       | genera: `id` (slugify)   |
| PUT    | `/admin/categories/{key}` | —                        |
| DELETE | `/admin/categories/{key}` | baja lógica vía `active` |

**Campos del CRUD del recurso — payload y respuesta (los `secret` no existen para el doc, R7.6)**

| Campo            | Tipo       | Obligatorio | Reglas                                    |
| ---------------- | ---------- | ----------- | ----------------------------------------- |
| `id`             | `slug`     | sí          | unique: true · generado: create · slugify |
| `name`           | `text`     | sí          | maxLength: 120                            |
| `description`    | `textarea` | no          | maxLength: 500                            |
| `block_id`       | `select`   | sí          | enum: menu_blocks · default: block-1      |
| `block_position` | `number`   | sí          | min: 1 · default: 1                       |
| `slug`           | `slug`     | no          | —                                         |
| `card`           | `group`    | no          | —                                         |
| `seo`            | `group`    | no          | —                                         |
| `active`         | `boolean`  | sí          | default: true                             |
| `position`       | `number`   | sí          | sistema                                   |

**Listado** — `listProjection`: `id`, `name`, `block_id`, `block_position`, `active`, `position`

**Relaciones inversas (`hasMany`)** — `products` → `products.category_id` (máximo 100 por padre). La expansión que exceda el límite responde **413**; no se trunca.

**Política** — read: `admin` · write: `admin` · cache: {"ttl":120} · audit · lock · visible en `/admin/schema`

### `combos`

titleField: `name` · kind: `collection` · sheet: `combos` · keyField: `id` · activeField: `active` · ordering: positioned

**Operaciones**

| Método | Path                  | Notas                    |
| ------ | --------------------- | ------------------------ |
| GET    | `/admin/combos`       | —                        |
| GET    | `/admin/combos/{key}` | —                        |
| POST   | `/admin/combos`       | genera: `id` (slugify)   |
| PUT    | `/admin/combos/{key}` | —                        |
| DELETE | `/admin/combos/{key}` | baja lógica vía `active` |

**Campos del CRUD del recurso — payload y respuesta (los `secret` no existen para el doc, R7.6)**

| Campo          | Tipo          | Obligatorio | Reglas                                               |
| -------------- | ------------- | ----------- | ---------------------------------------------------- |
| `id`           | `slug`        | sí          | unique: true · generado: create · slugify            |
| `name`         | `text`        | sí          | maxLength: 120                                       |
| `description`  | `textarea`    | no          | maxLength: 500                                       |
| `image_url`    | `image`       | sí          | —                                                    |
| `image_alt`    | `text`        | no          | maxLength: 160                                       |
| `includes`     | `string-list` | no          | —                                                    |
| `price`        | `currency`    | sí          | min: 0                                               |
| `price_before` | `currency`    | no          | min: 0                                               |
| `card`         | `select`      | no          | enum: combo_card_designs · default: combo-card-pizza |
| `slug`         | `slug`        | no          | —                                                    |
| `seo`          | `group`       | no          | —                                                    |
| `active`       | `boolean`     | sí          | default: true                                        |
| `position`     | `number`      | sí          | sistema                                              |

**Listado** — `listProjection`: `id`, `image_url`, `name`, `price`, `price_before`, `card`, `active`, `position`

**Política** — read: `admin` · write: `admin` · cache: {"ttl":120} · audit · lock · visible en `/admin/schema`

### `dashboard`

titleField: `label` · kind: `dashboard` · sheet: `—` · keyField: `id`

**Operaciones**

| Método | Path | Notas |
| ------ | ---- | ----- |

**Campos del CRUD del recurso — payload y respuesta (los `secret` no existen para el doc, R7.6)**

| Campo | Tipo | Obligatorio | Reglas |
| ----- | ---- | ----------- | ------ |

**Listado** — `listProjection`: —

**Política** — read: `admin` · write: `admin` · visible en `/admin/schema`

### `enlaces`

titleField: `title` · kind: `singleton` · sheet: `enlaces_config` · keyField: `key` · ordering: none

**Operaciones**

| Método | Path             | Notas |
| ------ | ---------------- | ----- |
| GET    | `/admin/enlaces` | —     |
| PUT    | `/admin/enlaces` | —     |

**Campos del CRUD del recurso — payload y respuesta (los `secret` no existen para el doc, R7.6)**

| Campo                    | Tipo       | Obligatorio | Reglas                    |
| ------------------------ | ---------- | ----------- | ------------------------- |
| `meta`                   | `group`    | sí          | —                         |
| `blocks`                 | `list`     | no          | —                         |
| `blocks.id`              | `text`     | sí          | maxLength: 80             |
| `blocks.type`            | `select`   | sí          | enum: enlaces_block_types |
| `blocks.enabled`         | `boolean`  | sí          | default: true             |
| `blocks.style`           | `select`   | no          | enum: enlaces_link_styles |
| `blocks.label`           | `text`     | no          | maxLength: 120            |
| `blocks.sublabel`        | `text`     | no          | maxLength: 160            |
| `blocks.icon`            | `text`     | no          | maxLength: 40             |
| `blocks.color`           | `text`     | no          | maxLength: 40             |
| `blocks.href`            | `text`     | no          | maxLength: 240            |
| `blocks.target`          | `select`   | no          | enum: link_targets        |
| `blocks.title`           | `text`     | no          | maxLength: 120            |
| `blocks.subtitle`        | `text`     | no          | maxLength: 160            |
| `blocks.description`     | `textarea` | no          | maxLength: 400            |
| `blocks.image_url`       | `image`    | no          | —                         |
| `blocks.accent`          | `text`     | no          | maxLength: 40             |
| `blocks.cta_label`       | `text`     | no          | maxLength: 80             |
| `blocks.cta_href`        | `text`     | no          | maxLength: 200            |
| `blocks.cta_message`     | `text`     | no          | maxLength: 240            |
| `blocks.filter`          | `text`     | no          | maxLength: 60             |
| `blocks.category_filter` | `text`     | no          | maxLength: 80             |
| `blocks.max_items`       | `number`   | no          | min: 1                    |
| `blocks.provider`        | `text`     | no          | maxLength: 40             |
| `blocks.video_id`        | `text`     | no          | maxLength: 120            |
| `blocks.autoplay`        | `boolean`  | no          | —                         |
| `blocks.muted`           | `boolean`  | no          | —                         |
| `blocks.caption`         | `text`     | no          | maxLength: 240            |

**Listado** — `listProjection`: —

**Política** — read: `admin` · write: `admin` · cache: {"ttl":120} · audit · lock · visible en `/admin/schema`

### `flyers`

titleField: `enabled` · kind: `singleton` · sheet: `flyers_config` · keyField: `key` · ordering: none

**Operaciones**

| Método | Path            | Notas |
| ------ | --------------- | ----- |
| GET    | `/admin/flyers` | —     |
| PUT    | `/admin/flyers` | —     |

**Campos del CRUD del recurso — payload y respuesta (los `secret` no existen para el doc, R7.6)**

| Campo                   | Tipo      | Obligatorio | Reglas              |
| ----------------------- | --------- | ----------- | ------------------- |
| `enabled`               | `boolean` | sí          | default: true       |
| `delay_seconds`         | `number`  | sí          | min: 0 · default: 5 |
| `show_once_per_session` | `boolean` | sí          | default: true       |
| `items`                 | `list`    | no          | —                   |
| `items.id`              | `slug`    | sí          | —                   |
| `items.title`           | `text`    | sí          | maxLength: 120      |
| `items.image`           | `image`   | sí          | —                   |
| `items.alt`             | `text`    | no          | maxLength: 160      |
| `items.link`            | `text`    | no          | maxLength: 300      |

**Listado** — `listProjection`: —

**Política** — read: `admin` · write: `admin` · cache: {"ttl":120} · audit · lock · visible en `/admin/schema`

### `gallery`

titleField: `title` · kind: `collection` · sheet: `gallery` · keyField: `id` · activeField: `active` · ordering: positioned

**Operaciones**

| Método | Path                   | Notas                    |
| ------ | ---------------------- | ------------------------ |
| GET    | `/admin/gallery`       | —                        |
| GET    | `/admin/gallery/{key}` | —                        |
| POST   | `/admin/gallery`       | genera: `id` (slugify)   |
| PUT    | `/admin/gallery/{key}` | —                        |
| DELETE | `/admin/gallery/{key}` | baja lógica vía `active` |

**Campos del CRUD del recurso — payload y respuesta (los `secret` no existen para el doc, R7.6)**

| Campo          | Tipo       | Obligatorio | Reglas                                    |
| -------------- | ---------- | ----------- | ----------------------------------------- |
| `id`           | `slug`     | sí          | unique: true · generado: create · slugify |
| `title`        | `text`     | sí          | maxLength: 120                            |
| `category`     | `text`     | sí          | maxLength: 80                             |
| `type`         | `select`   | sí          | enum: gallery_types · default: image      |
| `image_url`    | `image`    | no          | —                                         |
| `media_url`    | `url`      | no          | —                                         |
| `poster`       | `image`    | no          | —                                         |
| `embed_html`   | `textarea` | no          | maxLength: 2000                           |
| `aspect_ratio` | `text`     | no          | maxLength: 20                             |
| `alt`          | `text`     | sí          | maxLength: 160                            |
| `description`  | `textarea` | no          | maxLength: 500                            |
| `active`       | `boolean`  | sí          | default: true                             |
| `position`     | `number`   | sí          | sistema                                   |

**Listado** — `listProjection`: `id`, `image_url`, `title`, `category`, `type`, `active`, `position`

**Política** — read: `admin` · write: `admin` · cache: {"ttl":120} · audit · lock · visible en `/admin/schema`

### `landing`

titleField: `title` · kind: `singleton` · sheet: `landing_config` · keyField: `key` · ordering: none

**Operaciones**

| Método | Path             | Notas |
| ------ | ---------------- | ----- |
| GET    | `/admin/landing` | —     |
| PUT    | `/admin/landing` | —     |

**Campos del CRUD del recurso — payload y respuesta (los `secret` no existen para el doc, R7.6)**

| Campo                     | Tipo       | Obligatorio | Reglas                    |
| ------------------------- | ---------- | ----------- | ------------------------- |
| `meta`                    | `group`    | no          | —                         |
| `hero`                    | `group`    | sí          | —                         |
| `hero_video`              | `group`    | no          | —                         |
| `hero_cta`                | `group`    | no          | —                         |
| `blocks`                  | `list`     | no          | —                         |
| `blocks.id`               | `text`     | sí          | maxLength: 80             |
| `blocks.type`             | `select`   | sí          | enum: landing_block_types |
| `blocks.enabled`          | `boolean`  | sí          | default: true             |
| `blocks.title`            | `text`     | no          | maxLength: 120            |
| `blocks.badge`            | `text`     | no          | maxLength: 60             |
| `blocks.max_items`        | `number`   | no          | min: 1                    |
| `blocks.see_all_label`    | `text`     | no          | maxLength: 60             |
| `blocks.see_all_href`     | `text`     | no          | maxLength: 120            |
| `blocks.category_filter`  | `text`     | no          | maxLength: 80             |
| `media_items`             | `list`     | no          | —                         |
| `media_items.id`          | `text`     | sí          | maxLength: 80             |
| `media_items.type`        | `select`   | sí          | enum: landing_media_types |
| `media_items.enabled`     | `boolean`  | sí          | default: true             |
| `media_items.layout`      | `text`     | no          | maxLength: 40             |
| `media_items.image_url`   | `image`    | no          | —                         |
| `media_items.alt`         | `text`     | no          | maxLength: 160            |
| `media_items.title`       | `text`     | no          | maxLength: 120            |
| `media_items.description` | `textarea` | no          | maxLength: 400            |
| `media_items.min_height`  | `text`     | no          | maxLength: 40             |
| `media_items.cta_label`   | `text`     | no          | maxLength: 80             |
| `media_items.cta_href`    | `text`     | no          | maxLength: 200            |
| `media_items.cta_message` | `text`     | no          | maxLength: 240            |
| `media_items.cta_target`  | `select`   | no          | enum: link_targets        |
| `media_items.href`        | `text`     | no          | maxLength: 200            |
| `media_items.message`     | `text`     | no          | maxLength: 240            |
| `media_items.target`      | `select`   | no          | enum: link_targets        |
| `media_items.provider`    | `text`     | no          | maxLength: 40             |
| `media_items.video_id`    | `text`     | no          | maxLength: 120            |
| `media_items.caption`     | `text`     | no          | maxLength: 240            |
| `nav_cards`               | `list`     | no          | —                         |
| `nav_cards.id`            | `text`     | sí          | maxLength: 80             |
| `nav_cards.icon`          | `text`     | sí          | maxLength: 40             |
| `nav_cards.title`         | `text`     | sí          | maxLength: 80             |
| `nav_cards.description`   | `textarea` | sí          | maxLength: 300            |
| `nav_cards.cta_label`     | `text`     | sí          | maxLength: 60             |
| `nav_cards.href`          | `text`     | sí          | maxLength: 200            |

**Listado** — `listProjection`: —

**Política** — read: `admin` · write: `admin` · cache: {"ttl":120} · audit · lock · visible en `/admin/schema`

### `products`

titleField: `name` · kind: `collection` · sheet: `products` · keyField: `id` · activeField: `active` · ordering: positioned

**Operaciones**

| Método | Path                    | Notas                    |
| ------ | ----------------------- | ------------------------ |
| GET    | `/admin/products`       | —                        |
| GET    | `/admin/products/{key}` | —                        |
| POST   | `/admin/products`       | genera: `id` (slugify)   |
| PUT    | `/admin/products/{key}` | —                        |
| DELETE | `/admin/products/{key}` | baja lógica vía `active` |

**Campos del CRUD del recurso — payload y respuesta (los `secret` no existen para el doc, R7.6)**

| Campo                       | Tipo       | Obligatorio | Reglas                                    |
| --------------------------- | ---------- | ----------- | ----------------------------------------- |
| `id`                        | `slug`     | sí          | unique: true · generado: create · slugify |
| `name`                      | `text`     | sí          | maxLength: 140                            |
| `description`               | `textarea` | no          | maxLength: 500                            |
| `category_id`               | `relation` | sí          | —                                         |
| `image_url`                 | `image`    | no          | —                                         |
| `image_alt`                 | `text`     | no          | maxLength: 160                            |
| `cloudinary_id`             | `text`     | no          | maxLength: 160                            |
| `price`                     | `currency` | sí          | min: 0                                    |
| `qty_label`                 | `text`     | no          | maxLength: 40                             |
| `is_recommended`            | `boolean`  | sí          | default: false                            |
| `is_hidden`                 | `boolean`  | sí          | default: false                            |
| `price_range_id`            | `text`     | no          | maxLength: 80                             |
| `price_range_name`          | `text`     | no          | maxLength: 120                            |
| `units_label_one`           | `text`     | no          | maxLength: 40                             |
| `units_label_other`         | `text`     | no          | maxLength: 40                             |
| `price_range_entries`       | `list`     | no          | —                                         |
| `price_range_entries.qty`   | `number`   | sí          | min: 1                                    |
| `price_range_entries.price` | `currency` | sí          | min: 0                                    |
| `price_range_entries.bonus` | `text`     | no          | maxLength: 80                             |
| `price_range_entries.label` | `text`     | no          | maxLength: 80                             |
| `slug`                      | `slug`     | no          | —                                         |
| `seo`                       | `group`    | no          | —                                         |
| `active`                    | `boolean`  | sí          | default: true                             |
| `position`                  | `number`   | sí          | sistema                                   |

**Listado** — `listProjection`: `id`, `image_url`, `name`, `category_id`, `price`, `is_recommended`, `is_hidden`, `active`, `position`

**Política** — read: `admin` · write: `admin` · cache: {"ttl":120} · audit · lock · visible en `/admin/schema`

### `promotions`

titleField: `name` · kind: `collection` · sheet: `promotions` · keyField: `id` · activeField: `active` · ordering: positioned

**Operaciones**

| Método | Path                      | Notas                    |
| ------ | ------------------------- | ------------------------ |
| GET    | `/admin/promotions`       | —                        |
| GET    | `/admin/promotions/{key}` | —                        |
| POST   | `/admin/promotions`       | genera: `id` (slugify)   |
| PUT    | `/admin/promotions/{key}` | —                        |
| DELETE | `/admin/promotions/{key}` | baja lógica vía `active` |

**Campos del CRUD del recurso — payload y respuesta (los `secret` no existen para el doc, R7.6)**

| Campo          | Tipo          | Obligatorio | Reglas                                                       |
| -------------- | ------------- | ----------- | ------------------------------------------------------------ |
| `id`           | `slug`        | sí          | unique: true · generado: create · slugify                    |
| `slug`         | `slug`        | no          | —                                                            |
| `name`         | `text`        | sí          | maxLength: 120                                               |
| `description`  | `textarea`    | no          | maxLength: 500                                               |
| `image_url`    | `image`       | sí          | —                                                            |
| `image_alt`    | `text`        | no          | maxLength: 160                                               |
| `includes`     | `string-list` | no          | —                                                            |
| `price`        | `currency`    | sí          | min: 0                                                       |
| `price_before` | `currency`    | no          | min: 0                                                       |
| `valid_until`  | `date`        | no          | —                                                            |
| `card`         | `select`      | no          | enum: promotion_card_designs · default: promotion-card-pizza |
| `seo`          | `group`       | no          | —                                                            |
| `active`       | `boolean`     | sí          | default: true                                                |
| `position`     | `number`      | sí          | sistema                                                      |

**Listado** — `listProjection`: `id`, `image_url`, `name`, `price`, `price_before`, `valid_until`, `active`, `position`

**Política** — read: `admin` · write: `admin` · cache: {"ttl":120} · audit · lock · visible en `/admin/schema`

### `settings`

titleField: `name` · kind: `singleton` · sheet: `settings_config` · keyField: `key` · ordering: none

**Operaciones**

| Método | Path              | Notas |
| ------ | ----------------- | ----- |
| GET    | `/admin/settings` | —     |
| PUT    | `/admin/settings` | —     |

**Campos del CRUD del recurso — payload y respuesta (los `secret` no existen para el doc, R7.6)**

| Campo                           | Tipo          | Obligatorio | Reglas                             |
| ------------------------------- | ------------- | ----------- | ---------------------------------- |
| `name`                          | `text`        | sí          | maxLength: 120                     |
| `slug`                          | `slug`        | no          | —                                  |
| `phone`                         | `phone`       | sí          | —                                  |
| `address`                       | `text`        | sí          | maxLength: 240                     |
| `timezone`                      | `text`        | sí          | default: America/Lima              |
| `currency`                      | `text`        | sí          | pattern: ^[A-Z]{3}$ · default: PEN |
| `language`                      | `text`        | sí          | default: es                        |
| `payment_methods`               | `multiselect` | no          | enum: payment_methods              |
| `max_order_quantity`            | `number`      | sí          | min: 1 · default: 20               |
| `google_maps`                   | `url`         | no          | —                                  |
| `geo`                           | `group`       | sí          | —                                  |
| `whatsapp`                      | `group`       | sí          | —                                  |
| `delivery`                      | `group`       | sí          | —                                  |
| `social_media`                  | `group`       | no          | —                                  |
| `seo`                           | `group`       | sí          | —                                  |
| `whatsapp_contacts`             | `list`        | no          | —                                  |
| `whatsapp_contacts.label`       | `text`        | sí          | maxLength: 80                      |
| `whatsapp_contacts.number`      | `phone`       | sí          | —                                  |
| `whatsapp_contacts.description` | `text`        | no          | maxLength: 160                     |
| `delivery_zones`                | `list`        | no          | —                                  |
| `delivery_zones.id`             | `slug`        | sí          | —                                  |
| `delivery_zones.name`           | `text`        | sí          | maxLength: 100                     |
| `delivery_zones.fee`            | `currency`    | sí          | min: 0                             |
| `business_hours`                | `list`        | no          | —                                  |
| `business_hours.day`            | `select`      | sí          | enum: weekdays                     |
| `business_hours.isOpen`         | `boolean`     | sí          | default: true                      |
| `business_hours.open`           | `time`        | sí          | —                                  |
| `business_hours.close`          | `time`        | sí          | —                                  |
| `tags`                          | `string-list` | no          | —                                  |
| `seo_keywords`                  | `string-list` | no          | —                                  |

**Listado** — `listProjection`: —

**Política** — read: `admin` · write: `admin` · cache: {"ttl":120} · audit · lock · visible en `/admin/schema`

### `theme`

titleField: `title` · kind: `singleton` · sheet: `theme_config` · keyField: `key` · ordering: none

**Operaciones**

| Método | Path           | Notas |
| ------ | -------------- | ----- |
| GET    | `/admin/theme` | —     |
| PUT    | `/admin/theme` | —     |

**Campos del CRUD del recurso — payload y respuesta (los `secret` no existen para el doc, R7.6)**

| Campo                         | Tipo       | Obligatorio | Reglas                       |
| ----------------------------- | ---------- | ----------- | ---------------------------- |
| `page`                        | `group`    | sí          | —                            |
| `brand`                       | `group`    | sí          | —                            |
| `share`                       | `group`    | sí          | —                            |
| `header_layout`               | `group`    | sí          | —                            |
| `header_actions`              | `list`     | no          | —                            |
| `header_actions.type`         | `select`   | sí          | enum: header_action_types    |
| `header_actions.href`         | `text`     | no          | maxLength: 200               |
| `header_actions.label`        | `text`     | no          | maxLength: 80                |
| `header_actions.title`        | `text`     | no          | maxLength: 120               |
| `header_actions.icon`         | `select`   | no          | enum: header_action_icons    |
| `decorations`                 | `list`     | no          | —                            |
| `decorations.block_id`        | `select`   | sí          | enum: menu_blocks            |
| `decorations.slot`            | `select`   | sí          | enum: theme_slots            |
| `decorations.type`            | `select`   | sí          | enum: theme_decoration_types |
| `decorations.group_key`       | `text`     | no          | maxLength: 80                |
| `decorations.src`             | `image`    | no          | —                            |
| `decorations.alt`             | `text`     | no          | maxLength: 120               |
| `decorations.css_class`       | `text`     | no          | maxLength: 400               |
| `decorations.container_class` | `text`     | no          | maxLength: 400               |
| `decorations.animation`       | `text`     | no          | maxLength: 60                |
| `decorations.attrs_json`      | `text`     | no          | maxLength: 500               |
| `decorations.rail_items_json` | `textarea` | no          | maxLength: 2000              |

**Listado** — `listProjection`: —

**Política** — read: `admin` · write: `admin` · cache: {"ttl":120} · audit · lock · visible en `/admin/schema`

## Resumen

| #   | Método | Ruta                      | Acceso  | Límites                                                  | Recurso | `input` | `output` | `since` |
| --- | ------ | ------------------------- | ------- | -------------------------------------------------------- | ------- | ------- | -------- | ------- |
| 1   | POST   | `/admin/audit-prune`      | admin   | `1/min`                                                  | —       | sí      | sí       | `1.0`   |
| 2   | GET    | `/admin/dashboard`        | admin   | `60/min`                                                 | —       | no      | sí       | `1.0`   |
| 3   | POST   | `/admin/deploy`           | admin   | `10/min`                                                 | —       | sí      | sí       | `1.0`   |
| 4   | GET    | `/admin/schema`           | admin   | —                                                        | —       | no      | no       | `1.0`   |
| 5   | GET    | `/admin/sheet-drift`      | admin   | —                                                        | —       | no      | no       | `1.0`   |
| 6   | POST   | `/admin/upload-signature` | admin   | `30/min`                                                 | —       | sí      | sí       | `1.0`   |
| 7   | POST   | `/auth/login`             | public  | `{"read":"10/min","write":"10/min","account":"5/15min"}` | —       | sí      | sí       | `1.0`   |
| 8   | POST   | `/auth/logout`            | session | —                                                        | —       | no      | sí       | `1.0`   |
| 9   | POST   | `/auth/logout-all`        | session | —                                                        | —       | no      | sí       | `1.0`   |
| 10  | POST   | `/auth/me`                | session | —                                                        | —       | no      | sí       | `1.0`   |
| 11  | GET    | `/public/combos`          | public  | `120/min`                                                | —       | no      | no       | `1.0`   |
| 12  | GET    | `/public/enlaces`         | public  | `120/min`                                                | —       | no      | no       | `1.0`   |
| 13  | GET    | `/public/flyers`          | public  | `120/min`                                                | —       | no      | no       | `1.0`   |
| 14  | GET    | `/public/gallery`         | public  | `120/min`                                                | —       | no      | no       | `1.0`   |
| 15  | GET    | `/public/landing`         | public  | `120/min`                                                | —       | no      | no       | `1.0`   |
| 16  | GET    | `/public/menu`            | public  | `120/min`                                                | —       | no      | no       | `1.0`   |
| 17  | GET    | `/public/promotions`      | public  | `120/min`                                                | —       | no      | no       | `1.0`   |
| 18  | GET    | `/public/settings`        | public  | `120/min`                                                | —       | no      | no       | `1.0`   |
| 19  | GET    | `/public/theme`           | public  | `120/min`                                                | —       | no      | no       | `1.0`   |

## Endpoints

### `POST /admin/audit-prune`

| Handler            | Acceso | Límites | Recurso | `cache` | `since` |
| ------------------ | ------ | ------- | ------- | ------- | ------- |
| `handleAuditPrune` | admin  | 1/min   | —       | —       | `1.0`   |

**input — se valida ANTES del handler (422 si falla)**

| Campo      | Tipo      | Obligatorio | Reglas        |
| ---------- | --------- | ----------- | ------------- |
| `resource` | `text`    | no          | maxLength: 64 |
| `apply`    | `boolean` | no          | —             |

**output — se valida sólo en dev (500 si falla)**

| Campo     | Tipo      | Obligatorio | Reglas |
| --------- | --------- | ----------- | ------ |
| `ok`      | `boolean` | sí          | —      |
| `dryRun`  | `boolean` | sí          | —      |
| `checked` | `number`  | sí          | —      |
| `stale`   | `number`  | sí          | —      |
| `removed` | `number`  | sí          | —      |

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "token": "<token de sesión/admin>",
  "method": "POST",
  "path": "/admin/audit-prune",
  "payload": {
    "resource": "<resource>",
    "apply": true
  }
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 401/403 (sesión o acceso) · 404 (ruta o registro inexistente) · 422 (contrato de entrada) · 429 (límite) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

**Errores específicos declarados** — `status` es el código de aplicación dentro de `error`; Apps Script responde HTTP 200.

| `status` | `code` | Significado                                                     |
| -------- | ------ | --------------------------------------------------------------- |
| **400**  | —      | Recurso desconocido o sin `policies.audit.retention` declarado. |

Los campos **no declarados en `input` no se validan por el contrato**; el handler recibe el payload original.

---

### `GET /admin/dashboard`

| Handler           | Acceso | Límites | Recurso | `cache` | `since` |
| ----------------- | ------ | ------- | ------- | ------- | ------- |
| `handleDashboard` | admin  | 60/min  | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output — se valida sólo en dev (500 si falla)**

| Campo                 | Tipo     | Obligatorio | Reglas |
| --------------------- | -------- | ----------- | ------ |
| `totalCategories`     | `number` | sí          | —      |
| `totalProducts`       | `number` | sí          | —      |
| `recommendedProducts` | `number` | sí          | —      |
| `totalCombos`         | `number` | sí          | —      |
| `totalPromotions`     | `number` | sí          | —      |
| `totalGalleryItems`   | `number` | sí          | —      |
| `totalFlyers`         | `number` | sí          | —      |

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "token": "<token de sesión/admin>",
  "method": "GET",
  "path": "/admin/dashboard",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 401/403 (sesión o acceso) · 404 (ruta o registro inexistente) · 429 (límite) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

---

### `POST /admin/deploy`

| Handler              | Acceso | Límites | Recurso | `cache` | `since` |
| -------------------- | ------ | ------- | ------- | ------- | ------- |
| `handleVercelDeploy` | admin  | 10/min  | —       | —       | `1.0`   |

**input — se valida ANTES del handler (422 si falla)**

| Campo   | Tipo      | Obligatorio | Reglas |
| ------- | --------- | ----------- | ------ |
| `force` | `boolean` | no          | —      |

**output — se valida sólo en dev (500 si falla)**

| Campo       | Tipo      | Obligatorio | Reglas |
| ----------- | --------- | ----------- | ------ |
| `triggered` | `boolean` | sí          | —      |
| `status`    | `number`  | sí          | —      |
| `reason`    | `text`    | sí          | —      |
| `throttled` | `boolean` | sí          | —      |

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "token": "<token de sesión/admin>",
  "method": "POST",
  "path": "/admin/deploy",
  "payload": {
    "force": true
  }
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 401/403 (sesión o acceso) · 404 (ruta o registro inexistente) · 422 (contrato de entrada) · 429 (límite) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

Los campos **no declarados en `input` no se validan por el contrato**; el handler recibe el payload original.

---

### `GET /admin/schema`

| Handler        | Acceso | Límites | Recurso | `cache` | `since` |
| -------------- | ------ | ------- | ------- | ------- | ------- |
| `handleSchema` | admin  | —       | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output** — sin contrato declarado.

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "token": "<token de sesión/admin>",
  "method": "GET",
  "path": "/admin/schema",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 401/403 (sesión o acceso) · 404 (ruta o registro inexistente) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

---

### `GET /admin/sheet-drift`

| Handler            | Acceso | Límites | Recurso | `cache` | `since` |
| ------------------ | ------ | ------- | ------- | ------- | ------- |
| `handleSheetDrift` | admin  | —       | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output** — sin contrato declarado.

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "token": "<token de sesión/admin>",
  "method": "GET",
  "path": "/admin/sheet-drift",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 401/403 (sesión o acceso) · 404 (ruta o registro inexistente) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

---

### `POST /admin/upload-signature`

| Handler                 | Acceso | Límites | Recurso | `cache` | `since` |
| ----------------------- | ------ | ------- | ------- | ------- | ------- |
| `handleUploadSignature` | admin  | 30/min  | —       | —       | `1.0`   |

**input — se valida ANTES del handler (422 si falla)**

| Campo      | Tipo   | Obligatorio | Reglas        |
| ---------- | ------ | ----------- | ------------- |
| `resource` | `text` | sí          | maxLength: 64 |
| `field`    | `text` | no          | maxLength: 64 |

**output — se valida sólo en dev (500 si falla)**

| Campo             | Tipo     | Obligatorio | Reglas |
| ----------------- | -------- | ----------- | ------ |
| `cloud_name`      | `text`   | sí          | —      |
| `api_key`         | `text`   | sí          | —      |
| `timestamp`       | `number` | sí          | —      |
| `signature`       | `text`   | sí          | —      |
| `folder`          | `text`   | sí          | —      |
| `allowed_formats` | `text`   | sí          | —      |
| `upload_url`      | `url`    | sí          | —      |

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "token": "<token de sesión/admin>",
  "method": "POST",
  "path": "/admin/upload-signature",
  "payload": {
    "resource": "<resource>",
    "field": "<field>"
  }
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 401/403 (sesión o acceso) · 404 (ruta o registro inexistente) · 422 (contrato de entrada) · 429 (límite) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

Los campos **no declarados en `input` no se validan por el contrato**; el handler recibe el payload original.

---

### `POST /auth/login`

| Handler           | Acceso | Límites                                                | Recurso | `cache` | `since` |
| ----------------- | ------ | ------------------------------------------------------ | ------- | ------- | ------- |
| `handleAuthLogin` | public | {"read":"10/min","write":"10/min","account":"5/15min"} | —       | —       | `1.0`   |

**input — se valida ANTES del handler (422 si falla)**

| Campo      | Tipo     | Obligatorio | Reglas |
| ---------- | -------- | ----------- | ------ |
| `email`    | `email`  | no          | —      |
| `password` | `secret` | no          | —      |

**output — se valida sólo en dev (500 si falla)**

| Campo   | Tipo    | Obligatorio | Reglas |
| ------- | ------- | ----------- | ------ |
| `token` | `text`  | sí          | —      |
| `user`  | `group` | sí          | —      |

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "method": "POST",
  "path": "/auth/login",
  "payload": {
    "email": "usuario@example.com",
    "password": "<PASSWORD>"
  }
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 404 (ruta o registro inexistente) · 422 (contrato de entrada) · 429 (límite) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

Los campos **no declarados en `input` no se validan por el contrato**; el handler recibe el payload original.

---

### `POST /auth/logout`

| Handler            | Acceso  | Límites | Recurso | `cache` | `since` |
| ------------------ | ------- | ------- | ------- | ------- | ------- |
| `handleAuthLogout` | session | —       | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output — se valida sólo en dev (500 si falla)**

| Campo       | Tipo      | Obligatorio | Reglas |
| ----------- | --------- | ----------- | ------ |
| `loggedOut` | `boolean` | sí          | —      |

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "token": "<token de sesión/admin>",
  "method": "POST",
  "path": "/auth/logout",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 401/403 (sesión o acceso) · 404 (ruta o registro inexistente) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

---

### `POST /auth/logout-all`

| Handler               | Acceso  | Límites | Recurso | `cache` | `since` |
| --------------------- | ------- | ------- | ------- | ------- | ------- |
| `handleAuthLogoutAll` | session | —       | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output — se valida sólo en dev (500 si falla)**

| Campo                    | Tipo      | Obligatorio | Reglas |
| ------------------------ | --------- | ----------- | ------ |
| `sessionsRevoked`        | `boolean` | sí          | —      |
| `effectiveWithinSeconds` | `number`  | sí          | —      |

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "token": "<token de sesión/admin>",
  "method": "POST",
  "path": "/auth/logout-all",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 401/403 (sesión o acceso) · 404 (ruta o registro inexistente) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

---

### `POST /auth/me`

| Handler        | Acceso  | Límites | Recurso | `cache` | `since` |
| -------------- | ------- | ------- | ------- | ------- | ------- |
| `handleAuthMe` | session | —       | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output — se valida sólo en dev (500 si falla)**

| Campo  | Tipo    | Obligatorio | Reglas |
| ------ | ------- | ----------- | ------ |
| `user` | `group` | sí          | —      |

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "token": "<token de sesión/admin>",
  "method": "POST",
  "path": "/auth/me",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 401/403 (sesión o acceso) · 404 (ruta o registro inexistente) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

---

### `GET /public/combos`

| Handler              | Acceso | Límites | Recurso | `cache` | `since` |
| -------------------- | ------ | ------- | ------- | ------- | ------- |
| `handlePublicCombos` | public | 120/min | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output** — sin contrato declarado.

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "method": "GET",
  "path": "/public/combos",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 404 (ruta o registro inexistente) · 429 (límite) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

---

### `GET /public/enlaces`

| Handler               | Acceso | Límites | Recurso | `cache` | `since` |
| --------------------- | ------ | ------- | ------- | ------- | ------- |
| `handlePublicEnlaces` | public | 120/min | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output** — sin contrato declarado.

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "method": "GET",
  "path": "/public/enlaces",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 404 (ruta o registro inexistente) · 429 (límite) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

---

### `GET /public/flyers`

| Handler              | Acceso | Límites | Recurso | `cache` | `since` |
| -------------------- | ------ | ------- | ------- | ------- | ------- |
| `handlePublicFlyers` | public | 120/min | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output** — sin contrato declarado.

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "method": "GET",
  "path": "/public/flyers",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 404 (ruta o registro inexistente) · 429 (límite) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

---

### `GET /public/gallery`

| Handler               | Acceso | Límites | Recurso | `cache` | `since` |
| --------------------- | ------ | ------- | ------- | ------- | ------- |
| `handlePublicGallery` | public | 120/min | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output** — sin contrato declarado.

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "method": "GET",
  "path": "/public/gallery",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 404 (ruta o registro inexistente) · 429 (límite) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

---

### `GET /public/landing`

| Handler               | Acceso | Límites | Recurso | `cache` | `since` |
| --------------------- | ------ | ------- | ------- | ------- | ------- |
| `handlePublicLanding` | public | 120/min | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output** — sin contrato declarado.

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "method": "GET",
  "path": "/public/landing",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 404 (ruta o registro inexistente) · 429 (límite) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

---

### `GET /public/menu`

| Handler            | Acceso | Límites | Recurso | `cache` | `since` |
| ------------------ | ------ | ------- | ------- | ------- | ------- |
| `handlePublicMenu` | public | 120/min | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output** — sin contrato declarado.

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "method": "GET",
  "path": "/public/menu",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 404 (ruta o registro inexistente) · 429 (límite) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

---

### `GET /public/promotions`

| Handler                  | Acceso | Límites | Recurso | `cache` | `since` |
| ------------------------ | ------ | ------- | ------- | ------- | ------- |
| `handlePublicPromotions` | public | 120/min | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output** — sin contrato declarado.

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "method": "GET",
  "path": "/public/promotions",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 404 (ruta o registro inexistente) · 429 (límite) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

---

### `GET /public/settings`

| Handler                | Acceso | Límites | Recurso | `cache` | `since` |
| ---------------------- | ------ | ------- | ------- | ------- | ------- |
| `handlePublicSettings` | public | 120/min | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output** — sin contrato declarado.

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "method": "GET",
  "path": "/public/settings",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 404 (ruta o registro inexistente) · 429 (límite) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.

---

### `GET /public/theme`

| Handler             | Acceso | Límites | Recurso | `cache` | `since` |
| ------------------- | ------ | ------- | ------- | ------- | ------- |
| `handlePublicTheme` | public | 120/min | —       | —       | `1.0`   |

**input** — sin contrato declarado.

**output** — sin contrato declarado.

**Cómo llamar** — envía siempre un `POST` HTTP a `API_URL`; el método de la operación va en `method` dentro del envelope.
Sustituye los parámetros `{...}` de `path` por valores URL-encoded. Los campos y filtros van en `payload`; los `params` declarados se extraen de la ruta y no se repiten en el body. El ejemplo usa valores ilustrativos, no necesariamente válidos para todas las reglas.

```json
{
  "method": "GET",
  "path": "/public/theme",
  "payload": {}
}
```

**Errores comunes del router** — 400 (JSON, envelope o método mal formados) · 404 (ruta o registro inexistente) · 429 (límite) · 500 (error interno). Los detalles específicos del handler se listan aparte cuando están declarados.
