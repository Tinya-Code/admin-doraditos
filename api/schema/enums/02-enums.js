// schema/enums/02-enums — Domain catalogs and placeholder patterns.
// Loaded before schema/resources/* and schema/validate-registry.js.

var SHEET_ENUMS = {
  payment_methods: ['yape', 'plin', 'visa', 'mastercard', 'efectivo', 'transferencia'],
  weekdays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
  timezones: [
    'America/Lima',
    'America/Bogota',
    'America/Santiago',
    'America/Argentina/Buenos_Aires',
    'America/Mexico_City',
    'America/Guayaquil',
    'America/La_Paz',
    'UTC',
  ],
  currencies: ['PEN', 'USD', 'ARS', 'CLP', 'COP', 'MXN', 'BOB'],
  languages: ['es', 'en', 'pt'],
  locales: ['es_PE', 'es_AR', 'es_CL', 'es_CO', 'es_MX', 'es_ES', 'en_US'],
  twitter_cards: ['summary_large_image', 'summary'],
  schema_org_types: [
    'Restaurant',
    'FastFoodRestaurant',
    'FoodEstablishment',
    'CafeOrCoffeeShop',
    'Bakery',
  ],
  price_ranges: ['$', '$$', '$$$', '$$$$'],
  menu_blocks: ['block-1', 'block-2', 'block-3', 'block-4', 'block-5', 'block-6'],
  product_card_designs: [
    'product-row',
    'product-card',
    'product-card-pizza-range',
    'product-card-pizza-range-image',
    'product-card-bebidas',
    'product-size-card',
  ],
  combo_card_designs: ['combo-card', 'combo-card-pizza'],
  promotion_card_designs: ['promotion-card', 'promotion-card-pizza'],
  gallery_types: ['image', 'video', 'embed'],
  gallery_aspect_ratios: ['16/9', '9/16', '4/5', '1/1', '4/3'],
  enlaces_themes: ['light', 'dark'],
  enlaces_block_types: [
    'link',
    'banner',
    'product-carousel',
    'video',
    'divider',
    'gallery-grid',
  ],
  enlaces_link_styles: ['default', 'social', 'primary'],
  enlaces_icons: ['whatsapp', 'utensils', 'instagram', 'facebook', 'tiktok', 'map-pin', 'phone'],
  enlaces_link_colors: ['default', 'instagram', 'facebook', 'tiktok', 'amber', 'neutral'],
  enlaces_carousel_filters: ['recommended', 'category'],
  enlaces_video_providers: ['tiktok', 'youtube', 'facebook'],
  link_targets: ['_self', '_blank', '_parent', '_top'],
  pricing_modes: ['single', 'range'],
};

var PLACEHOLDER_PATTERNS = ['example.com', 'reemplaza', 'lorem', 'TODO', '000 000 000'];

REGISTRY.enums.sheetEnums = SHEET_ENUMS;
REGISTRY.enums.placeholderPatterns = PLACEHOLDER_PATTERNS;
