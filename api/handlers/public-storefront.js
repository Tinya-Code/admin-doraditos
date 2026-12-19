// handlers/public-storefront — Domain handlers for /admin/dashboard and /public/*.
// Lives outside capabilities/, core/, and engine/ to preserve motor boundaries.

function psNonEmpty_(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function psNullableString_(value) {
  return psNonEmpty_(value) ? value : null;
}

function psSlugify_(value, fallback) {
  var s = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || fallback;
}

function psFormatDate_(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof formatDateCell_ === 'function') {
    var d = formatDateCell_(value);
    return d === '' ? null : d;
  }
  if (value instanceof Date && !isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  var s = String(value).trim();
  var m = s.match(/^(\d{4}-\d{2}-\d{2})(?:T|\s|$)/);
  return m ? m[1] : s || null;
}

function psFormatTime_(value) {
  if (typeof formatTimeCell_ === 'function') {
    return formatTimeCell_(value) || '00:00';
  }
  if (value instanceof Date && !isNaN(value.getTime())) {
    return value.toISOString().slice(11, 16);
  }
  var s = String(value || '').trim();
  var m = s.match(/(\d{1,2}):(\d{2})/);
  return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '00:00';
}

function psNormalizeWhatsappContact_(raw, idx) {
  var label = String((raw && raw.label) || '').trim() || 'Contacto ' + (idx + 1);
  var rawNum = String((raw && raw.number) || '').trim();
  var rawCc = String((raw && raw.country_code) || '')
    .replace(/\D/g, '')
    .trim();

  if (!rawCc && rawNum.charAt(0) === '+') {
    var digits = rawNum.replace(/\D/g, '');
    if (digits.indexOf('51') === 0 && digits.length >= 11) {
      rawCc = '51';
      rawNum = digits.slice(2);
    } else if (digits.length > 9) {
      rawCc = digits.slice(0, digits.length - 9);
      rawNum = digits.slice(digits.length - 9);
    }
  } else if (rawCc) {
    var cleanDigits = rawNum.replace(/\D/g, '');
    if (cleanDigits.indexOf(rawCc) === 0 && cleanDigits.length > rawCc.length + 6) {
      rawNum = cleanDigits.slice(rawCc.length);
    } else {
      rawNum = cleanDigits || rawNum;
    }
  }

  var roleRaw = String((raw && raw.role) || 'orders');
  var role =
    roleRaw === 'orders' || roleRaw === 'support' || roleRaw === 'general' ? roleRaw : 'orders';

  return {
    id: psNonEmpty_(raw && raw.id) ? String(raw.id) : psSlugify_(label, 'contacto-' + (idx + 1)),
    label: label,
    country_code: rawCc || '51',
    number: String(rawNum || ''),
    description: psNullableString_(raw && raw.description),
    role: role,
    is_primary: raw && raw.is_primary === true,
    enabled: !(raw && raw.enabled === false),
    message_template: psNullableString_(raw && raw.message_template),
  };
}

function psParseJson_(raw, fallback) {
  if (!psNonEmpty_(raw)) return fallback;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

function psReadCollection_(resourceId) {
  var resource = getResourceSchema(resourceId);
  if (!resource) return [];
  var ss = openSpreadsheet_();
  var map = storageMap_(resource);
  var data = readSheetData_(ss, map.sheet);
  var entries = sortPositionedEntries_(flatEntries_(map, data), map);

  var childBuckets = {};
  map.children.forEach(function (child) {
    var cData = readSheetData_(ss, child.sheet);
    var grouped = {};
    cData.rows.forEach(function (row) {
      var fk = child.fk ? String(headerValue_(cData.headers, row.values, child.fk)) : '';
      if (!grouped[fk]) grouped[fk] = [];
      grouped[fk].push(row);
    });
    childBuckets[child.key] = { headers: cData.headers, grouped: grouped };
  });

  return entries.map(function (entry) {
    var obj = flatToContract_(map, entry.flat);
    var parentKey = entry.flat[map.keyField];
    map.children.forEach(function (child) {
      var bucket = childBuckets[child.key];
      var fk = child.fk ? String(parentKey) : '';
      obj[child.key] = childRowsToItems_(
        child,
        bucket.headers,
        bucket.grouped[fk] || [],
        parentKey,
      );
    });
    return obj;
  });
}

function psReadSingleton_(resourceId) {
  var resource = getResourceSchema(resourceId);
  if (!resource) return {};
  var ss = openSpreadsheet_();
  var map = storageMap_(resource);
  return getSingleton_(ss, resource, map);
}

function psSeoIfPresent_(seo) {
  if (!seo || typeof seo !== 'object') return undefined;
  var hasTitle = psNonEmpty_(seo.title);
  var hasDesc = psNonEmpty_(seo.description);
  if (!hasTitle && !hasDesc) return undefined;
  return {
    title: hasTitle ? seo.title : null,
    description: hasDesc ? seo.description : null,
  };
}

function handleDashboard() {
  var categories = psReadCollection_('categories').filter(function (c) {
    return c.active !== false;
  });
  var products = psReadCollection_('products').filter(function (p) {
    return p.active !== false && p.is_hidden !== true;
  });
  var recommendedProducts = products.filter(function (p) {
    return p.is_recommended === true;
  });
  var combos = psReadCollection_('combos').filter(function (c) {
    return c.active !== false;
  });
  var promotions = psReadCollection_('promotions').filter(function (p) {
    return p.active !== false;
  });
  var gallery = psReadCollection_('gallery').filter(function (g) {
    return g.active !== false;
  });
  var flyers = psReadSingleton_('flyers');
  var flyerItems = Array.isArray(flyers.items) ? flyers.items : [];

  return {
    totalCategories: categories.length,
    totalProducts: products.length,
    recommendedProducts: recommendedProducts.length,
    totalCombos: combos.length,
    totalPromotions: promotions.length,
    totalGalleryItems: gallery.length,
    totalFlyers: flyerItems.length,
  };
}

function handlePublicSettings() {
  var s = psReadSingleton_('settings');
  var geo = s.geo || {};
  var wa = s.whatsapp || {};
  var del = s.delivery || {};
  var social = s.social_media || {};
  var seo = s.seo || {};

  var rawContacts = Array.isArray(s.whatsapp_contacts) ? s.whatsapp_contacts : [];
  var contacts = rawContacts.map(psNormalizeWhatsappContact_);
  if (contacts.length === 0 && psNonEmpty_(wa.number || s.phone)) {
    contacts.push(
      psNormalizeWhatsappContact_(
        {
          id: 'pedidos',
          label: 'Pedidos',
          number: String(wa.number || s.phone),
          role: 'orders',
          is_primary: true,
          enabled: true,
        },
        0,
      ),
    );
  }
  var hasPrimary = contacts.some(function (c) {
    return c.is_primary === true;
  });
  if (contacts.length > 0 && !hasPrimary) {
    contacts[0].is_primary = true;
  }

  var whatsappObj = {
    message_template: psNullableString_(wa.message_template),
    contacts: contacts,
  };

  var zones = (Array.isArray(s.delivery_zones) ? s.delivery_zones : []).map(function (z) {
    return {
      id: String(z.id || ''),
      name: String(z.name || ''),
      fee: Number(z.fee) || 0,
    };
  });

  var hours = {};
  (Array.isArray(s.business_hours) ? s.business_hours : []).forEach(function (h) {
    if (!psNonEmpty_(h.day)) return;
    hours[h.day] = {
      isOpen: h.isOpen === true,
      open: psFormatTime_(h.open),
      close: psFormatTime_(h.close),
    };
  });

  var data = {
    name: String(s.name || ''),
    phone: String(s.phone || ''),
    address: String(s.address || ''),
    geo: {
      lat: Number(geo.lat) || 0,
      lng: Number(geo.lng) || 0,
    },
    whatsapp: whatsappObj,
    timezone: String(s.timezone || 'America/Lima'),
    currency: String(s.currency || 'PEN'),
    language: String(s.language || 'es'),
    delivery: {
      enabled: del.enabled !== false,
      fee: Number(del.fee) || 0,
      charge_delivery: del.charge_delivery !== false,
      zones: zones,
    },
    payment_methods: Array.isArray(s.payment_methods) ? s.payment_methods : [],
    max_order_quantity: Number(s.max_order_quantity) || 20,
    social_media: {
      tiktok: typeof social.tiktok === 'string' ? social.tiktok : null,
      instagram: typeof social.instagram === 'string' ? social.instagram : null,
      facebook: typeof social.facebook === 'string' ? social.facebook : null,
    },
    google_maps: psNullableString_(s.google_maps),
    strict_schedule: s.strict_schedule !== false,
    business_hours: hours,
    tags: Array.isArray(s.tags) ? s.tags : [],
    seo: {
      site_name: String(seo.site_name || s.name || ''),
      title: String(seo.title || s.name || ''),
      description: String(seo.description || ''),
      keywords: Array.isArray(s.seo_keywords) ? s.seo_keywords : [],
      og_image: psNullableString_(seo.og_image),
    },
  };

  if (psNonEmpty_(s.slug)) data.slug = s.slug;

  return { data: data };
}

function psBuildPriceRange_(p) {
  var entriesRaw = Array.isArray(p.price_range_entries) ? p.price_range_entries : [];
  if (entriesRaw.length === 0) return null;

  var entries = entriesRaw.map(function (e) {
    var out = {
      qty: Number(e.qty) || 1,
      price: Number(e.price) || 0,
    };
    if (psNonEmpty_(e.bonus)) out.bonus = e.bonus;
    if (psNonEmpty_(e.label)) out.label = e.label;
    return out;
  });

  var prices = entries.map(function (e) {
    return e.price;
  });

  var range = {
    id: psNonEmpty_(p.price_range_id) ? p.price_range_id : p.id + '-range',
    entries: entries,
    min_price: Math.min.apply(null, prices),
    max_price: Math.max.apply(null, prices),
  };
  if (psNonEmpty_(p.price_range_name)) range.name = p.price_range_name;
  if (psNonEmpty_(p.units_label_one) && psNonEmpty_(p.units_label_other)) {
    range.units_label = {
      one: p.units_label_one,
      other: p.units_label_other,
    };
  }
  return range;
}

function handlePublicMenu() {
  var categories = psReadCollection_('categories').filter(function (c) {
    return c.active !== false;
  });
  var products = psReadCollection_('products').filter(function (p) {
    return p.active !== false;
  });

  var productsByCat = {};
  products.forEach(function (p) {
    var catId = String(p.category_id || '');
    if (!productsByCat[catId]) productsByCat[catId] = [];
    var priceRange = p.pricing_mode === 'single' ? null : psBuildPriceRange_(p);
    var image = {
      url: String(p.image_url || ''),
      alt: psNonEmpty_(p.image_alt) ? p.image_alt : String(p.name || ''),
    };
    if (psNonEmpty_(p.cloudinary_id)) image.cloudinary_id = p.cloudinary_id;

    var productOut = {
      id: String(p.id || ''),
      name: String(p.name || ''),
      description: String(p.description || ''),
      image: image,
      price: priceRange ? priceRange.min_price : Number(p.price) || 0,
      price_range: priceRange,
      qty_label: psNullableString_(p.qty_label),
      is_recommended: p.is_recommended === true,
      is_hidden: p.is_hidden === true,
      category_id: catId,
    };
    if (psNonEmpty_(p.slug)) productOut.slug = p.slug;
    var pSeo = psSeoIfPresent_(p.seo);
    if (pSeo) productOut.seo = pSeo;

    productsByCat[catId].push(productOut);
  });

  var blockOrder = [];
  var blockMap = {};
  categories.forEach(function (c) {
    var blockId = String(c.block_id || 'block-1');
    if (!blockMap[blockId]) {
      blockMap[blockId] = { id: blockId, categories: [] };
      blockOrder.push(blockId);
    }
    var catOut = {
      id: String(c.id || ''),
      name: String(c.name || ''),
      description: String(c.description || ''),
      block_id: blockId,
      products: productsByCat[c.id] || [],
    };
    if (psNonEmpty_(c.slug)) catOut.slug = c.slug;
    var cSeo = psSeoIfPresent_(c.seo);
    if (cSeo) catOut.seo = cSeo;

    blockMap[blockId].categories.push(catOut);
  });

  var blocks = blockOrder.map(function (id) {
    return blockMap[id];
  });

  return { data: { blocks: blocks } };
}

function handlePublicCombos() {
  var items = psReadCollection_('combos').filter(function (c) {
    return c.active !== false;
  });
  var data = items.map(function (c) {
    var out = {
      id: String(c.id || ''),
      name: String(c.name || ''),
      description: String(c.description || ''),
      image: {
        url: String(c.image_url || ''),
        alt: psNonEmpty_(c.image_alt) ? c.image_alt : String(c.name || ''),
      },
      price: Number(c.price) || 0,
      price_before:
        c.price_before !== undefined && c.price_before !== null && c.price_before !== ''
          ? Number(c.price_before)
          : null,
    };
    if (psNonEmpty_(c.slug)) out.slug = c.slug;
    if (Array.isArray(c.includes) && c.includes.length > 0) {
      out.includes = c.includes.map(String);
    }
    var seo = psSeoIfPresent_(c.seo);
    if (seo) out.seo = seo;
    return out;
  });
  return { data: data };
}

function handlePublicPromotions() {
  var items = psReadCollection_('promotions').filter(function (p) {
    return p.active !== false;
  });
  var data = items.map(function (p) {
    var out = {
      id: String(p.id || ''),
      name: String(p.name || ''),
      description: String(p.description || ''),
      image: {
        url: String(p.image_url || ''),
        alt: psNonEmpty_(p.image_alt) ? p.image_alt : String(p.name || ''),
      },
      price: Number(p.price) || 0,
      price_before:
        p.price_before !== undefined && p.price_before !== null && p.price_before !== ''
          ? Number(p.price_before)
          : null,
      valid_until: psFormatDate_(p.valid_until),
    };
    if (psNonEmpty_(p.slug)) out.slug = p.slug;
    if (Array.isArray(p.includes) && p.includes.length > 0) {
      out.includes = p.includes.map(String);
    }
    var seo = psSeoIfPresent_(p.seo);
    if (seo) out.seo = seo;
    return out;
  });
  return { data: data };
}

function handlePublicGallery() {
  var items = psReadCollection_('gallery').filter(function (g) {
    return g.active !== false;
  });
  var data = items.map(function (g) {
    var base = {
      id: String(g.id || ''),
      title: String(g.title || ''),
      category: String(g.category || ''),
      alt: String(g.alt || g.title || ''),
      description: String(g.description || ''),
      type: String(g.type || 'image'),
    };
    if (base.type === 'video') {
      base.url = String(g.media_url || '');
      if (psNonEmpty_(g.poster)) base.poster = g.poster;
      if (psNonEmpty_(g.aspect_ratio)) base.aspect_ratio = g.aspect_ratio;
      return base;
    }
    if (base.type === 'embed') {
      if (psNonEmpty_(g.media_url)) base.url = g.media_url;
      if (psNonEmpty_(g.embed_html)) base.embed_html = g.embed_html;
      base.aspect_ratio = psNonEmpty_(g.aspect_ratio) ? g.aspect_ratio : '16/9';
      return base;
    }
    base.type = 'image';
    base.url = String(g.image_url || g.media_url || '');
    return base;
  });
  return { data: data };
}

function handlePublicFlyers() {
  var f = psReadSingleton_('flyers');
  var items = (Array.isArray(f.items) ? f.items : []).map(function (item) {
    return {
      id: String(item.id || ''),
      title: String(item.title || ''),
      image: String(item.image || ''),
      alt: psNullableString_(item.alt),
      link: psNullableString_(item.link),
    };
  });
  return {
    enabled: f.enabled === true,
    delay_seconds: Number(f.delay_seconds) || 0,
    show_once_per_session: f.show_once_per_session !== false,
    items: items,
  };
}
