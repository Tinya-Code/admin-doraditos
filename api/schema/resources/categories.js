// schema/resources/categories — Menu categories grouped into menu blocks (menu.json v2).

REGISTRY.resources.categories = {
  id: 'categories',
  kind: 'collection',
  sheet: 'categories',
  keyField: 'id',
  immutableKey: true,
  titleField: 'name',
  ordering: 'positioned',
  orderStep: 1000,
  activeField: 'active',
  onDelete: 'restrict',
  dependents: ['products'],
  hasMany: {
    products: { resource: 'products', field: 'category_id', limit: 100 },
  },
  listProjection: ['id', 'name', 'block_id', 'block_position', 'active', 'position'],
  operations: {
    list: true,
    get: true,
    create: { computed: [{ field: 'id', transform: 'slugify', from: 'name' }] },
    update: true,
    remove: { mode: 'soft' },
    reorder: true,
    bulk: false,
  },
  policies: {
    access: { read: 'admin', write: 'admin' },
    cache: { ttl: 120 },
    audit: true,
    lock: true,
  },
  exposeToFront: true,
  fields: [
    { key: 'id', type: 'slug', required: true, unique: true, immutable: true, from: 'name' },
    { key: 'name', type: 'text', required: true, maxLength: 120 },
    { key: 'description', type: 'textarea', required: false, maxLength: 500 },
    { key: 'block_id', type: 'select', required: true, enum: 'menu_blocks', default: 'block-1' },
    { key: 'block_position', type: 'number', required: true, min: 1, default: 1 },
    { key: 'slug', type: 'slug', required: false },
    {
      key: 'seo',
      type: 'group',
      required: false,
      fields: [
        { key: 'title', type: 'text', required: false, maxLength: 160 },
        { key: 'description', type: 'textarea', required: false, maxLength: 400 },
      ],
    },
    { key: 'active', type: 'boolean', required: true, default: true },
    { key: 'position', type: 'number', required: true, system: true },
  ],
};
