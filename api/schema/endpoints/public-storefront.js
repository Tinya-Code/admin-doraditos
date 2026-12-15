// schema/endpoints/public-storefront — Public v2 endpoints consumed by the Astro storefront.

REGISTRY.endpoints.publicSettings = {
  route: '/public/settings',
  method: 'GET',
  access: 'public',
  limits: '120/min',
  handler: 'handlePublicSettings',
  since: '1.0',
};

REGISTRY.endpoints.publicMenu = {
  route: '/public/menu',
  method: 'GET',
  access: 'public',
  limits: '120/min',
  handler: 'handlePublicMenu',
  since: '1.0',
};

REGISTRY.endpoints.publicCombos = {
  route: '/public/combos',
  method: 'GET',
  access: 'public',
  limits: '120/min',
  handler: 'handlePublicCombos',
  since: '1.0',
};

REGISTRY.endpoints.publicPromotions = {
  route: '/public/promotions',
  method: 'GET',
  access: 'public',
  limits: '120/min',
  handler: 'handlePublicPromotions',
  since: '1.0',
};

REGISTRY.endpoints.publicGallery = {
  route: '/public/gallery',
  method: 'GET',
  access: 'public',
  limits: '120/min',
  handler: 'handlePublicGallery',
  since: '1.0',
};

REGISTRY.endpoints.publicFlyers = {
  route: '/public/flyers',
  method: 'GET',
  access: 'public',
  limits: '120/min',
  handler: 'handlePublicFlyers',
  since: '1.0',
};

REGISTRY.endpoints.publicTheme = {
  route: '/public/theme',
  method: 'GET',
  access: 'public',
  limits: '120/min',
  handler: 'handlePublicTheme',
  since: '1.0',
};

REGISTRY.endpoints.publicLanding = {
  route: '/public/landing',
  method: 'GET',
  access: 'public',
  limits: '120/min',
  handler: 'handlePublicLanding',
  since: '1.0',
};

REGISTRY.endpoints.publicEnlaces = {
  route: '/public/enlaces',
  method: 'GET',
  access: 'public',
  limits: '120/min',
  handler: 'handlePublicEnlaces',
  since: '1.0',
};
