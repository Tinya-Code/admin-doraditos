// schema/resources/flyers — Promotional flyer modal singleton (flyers.json v2).

REGISTRY.resources.flyers = {
  id: 'flyers',
  kind: 'singleton',
  sheet: 'flyers_config',
  kvColumns: ['key', 'value', 'type', 'note'],
  keyField: 'key',
  titleField: 'enabled',
  ordering: 'none',
  activeField: null,
  onDelete: 'none',
  dependents: [],
  listProjection: null,
  imageFolder: 'flyers',
  operations: {
    get: true,
    update: true,
    create: false,
    remove: false,
    reorder: false,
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
    { key: 'enabled', type: 'boolean', required: true, default: true },
    { key: 'delay_seconds', type: 'number', required: true, min: 0, default: 5 },
    { key: 'show_once_per_session', type: 'boolean', required: true, default: true },
    {
      key: 'items',
      type: 'list',
      sheet: 'flyers_items',
      positionField: 'position',
      itemFields: [
        { key: 'id', type: 'slug', required: true },
        { key: 'title', type: 'text', required: true, maxLength: 120 },
        { key: 'image', type: 'image', required: true },
        { key: 'alt', type: 'text', required: false, maxLength: 160 },
        { key: 'link', type: 'text', required: false, maxLength: 300 },
      ],
    },
  ],
};
