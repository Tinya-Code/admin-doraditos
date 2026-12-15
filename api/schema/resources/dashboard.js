// schema/resources/dashboard — Admin dashboard metrics descriptor (no sheet).

REGISTRY.resources.dashboard = {
  id: 'dashboard',
  kind: 'dashboard',
  sheet: null,
  keyField: 'id',
  titleField: 'label',
  exposeToFront: true,
  fields: [],
  policies: {
    access: { read: 'admin', write: 'admin' },
  },
};
