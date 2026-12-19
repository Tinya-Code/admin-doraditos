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
  menu_blocks: ['block-1', 'block-2', 'block-3', 'block-4', 'block-5', 'block-6', 'block-7'],
  whatsapp_roles: ['orders', 'support', 'general'],
  gallery_types: ['image', 'video', 'embed'],
  gallery_aspect_ratios: ['16/9', '9/16', '4/5', '1/1', '4/3'],
  pricing_modes: ['single', 'range'],
};

var PLACEHOLDER_PATTERNS = ['example.com', 'reemplaza', 'lorem', 'TODO', '000 000 000'];

REGISTRY.enums.sheetEnums = SHEET_ENUMS;
REGISTRY.enums.placeholderPatterns = PLACEHOLDER_PATTERNS;
