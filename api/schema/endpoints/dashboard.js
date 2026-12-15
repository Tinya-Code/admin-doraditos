// schema/endpoints/dashboard — Admin overview metrics endpoint.

REGISTRY.endpoints.dashboard = {
  route: '/admin/dashboard',
  method: 'GET',
  access: 'admin',
  limits: '60/min',
  handler: 'handleDashboard',
  output: {
    totalCategories: { type: 'number', required: true },
    totalProducts: { type: 'number', required: true },
    recommendedProducts: { type: 'number', required: true },
    totalCombos: { type: 'number', required: true },
    totalPromotions: { type: 'number', required: true },
    totalGalleryItems: { type: 'number', required: true },
    totalFlyers: { type: 'number', required: true },
  },
  since: '1.0',
};
