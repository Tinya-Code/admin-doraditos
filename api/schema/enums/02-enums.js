// schema/enums/02-enums — Domain catalogs and placeholder patterns.
// Loaded before schema/resources/* and schema/validate-registry.js.

var SHEET_ENUMS = {
  payment_methods: ['yape', 'plin', 'visa', 'mastercard', 'efectivo', 'transferencia'],
  weekdays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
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
  header_logo_positions: ['left', 'center'],
  header_action_types: ['link', 'share', 'whatsapp'],
  header_action_icons: ['images', 'map-pin', 'utensils', 'whatsapp'],
  theme_slots: ['left', 'right', 'extra'],
  theme_decoration_types: ['image', 'group', 'rail'],
  video_preload: ['none', 'metadata', 'auto'],
  landing_block_types: [
    'hero',
    'promotions',
    'recommended',
    'media',
    'nav-cards',
    'banner',
    'flyer',
    'video',
  ],
  landing_media_types: ['banner', 'flyer', 'video'],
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
  link_targets: ['_self', '_blank', '_parent', '_top'],
};

var PLACEHOLDER_PATTERNS = ['example.com', 'reemplaza', 'lorem', 'TODO', '000 000 000'];

REGISTRY.enums.sheetEnums = SHEET_ENUMS;
REGISTRY.enums.placeholderPatterns = PLACEHOLDER_PATTERNS;
