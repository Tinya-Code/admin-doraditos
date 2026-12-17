// handlers/public-storefront — Domain handlers for /admin/dashboard and /public/*.
// Lives outside capabilities/, core/, and engine/ to preserve motor boundaries.

function psNonEmpty_(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function psNullableString_(value) {
  return psNonEmpty_(value) ? value : null;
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

  var contacts = (Array.isArray(s.whatsapp_contacts) ? s.whatsapp_contacts : []).map(function (c) {
    var out = {
      label: String(c.label || ''),
      number: String(c.number || ''),
    };
    if (psNonEmpty_(c.description)) out.description = c.description;
    return out;
  });

  var whatsappObj = {
    number: String(wa.number || s.phone || ''),
    message_template: psNullableString_(wa.message_template),
  };
  if (contacts.length > 0) whatsappObj.contacts = contacts;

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
      open: String(h.open || '00:00'),
      close: String(h.close || '00:00'),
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
      title_template: String(seo.title_template || '%s'),
      description: String(seo.description || ''),
      keywords: Array.isArray(s.seo_keywords) ? s.seo_keywords : [],
      og_image: psNullableString_(seo.og_image),
      twitter_card: String(seo.twitter_card || 'summary_large_image'),
      locale: String(seo.locale || 'es_PE'),
      canonical_url: psNullableString_(seo.canonical_url),
      json_ld: {
        '@type': String(seo.json_ld_type || 'Restaurant'),
        servesCuisine: String(seo.serves_cuisine || 'Peruvian'),
        priceRange: String(seo.price_range || '$$'),
      },
    },
  };

  if (psNonEmpty_(s.slug)) data.slug = s.slug;

  return { data: data };
}

function psBuildCardMap_(card) {
  if (!card || typeof card !== 'object') return undefined;
  var mapped = {};
  if (psNonEmpty_(card.flat_with_image)) mapped['flat-with-image'] = card.flat_with_image;
  if (psNonEmpty_(card.flat_no_image)) mapped['flat-no-image'] = card.flat_no_image;
  if (psNonEmpty_(card.range_with_image)) mapped['range-with-image'] = card.range_with_image;
  if (psNonEmpty_(card.range_no_image)) mapped['range-no-image'] = card.range_no_image;
  return Object.keys(mapped).length > 0 ? mapped : undefined;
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
    var cardMap = psBuildCardMap_(c.card);
    if (cardMap) catOut.card = cardMap;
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
    if (psNonEmpty_(c.card)) out.card = c.card;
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
      valid_until: psNullableString_(p.valid_until),
    };
    if (psNonEmpty_(p.slug)) out.slug = p.slug;
    if (Array.isArray(p.includes) && p.includes.length > 0) {
      out.includes = p.includes.map(String);
    }
    if (psNonEmpty_(p.card)) out.card = p.card;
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

function handlePublicEnlaces() {
  var e = psReadSingleton_('enlaces');
  var metaRaw = e.meta || {};
  var meta = {
    title: String(metaRaw.title || ''),
    tagline: String(metaRaw.tagline || ''),
    logo_url: psNullableString_(metaRaw.logo_url),
    theme: metaRaw.theme === 'dark' ? 'dark' : 'light',
  };

  var blocks = (Array.isArray(e.blocks) ? e.blocks : []).map(function (b) {
    if (b.type === 'link') {
      var link = {
        id: String(b.id || ''),
        type: 'link',
        enabled: b.enabled !== false,
        style: psNonEmpty_(b.style) ? b.style : 'default',
        label: String(b.label || ''),
        sublabel: psNullableString_(b.sublabel),
        icon: String(b.icon || 'link'),
        href: String(b.href || '#'),
      };
      if (psNonEmpty_(b.color)) link.color = b.color;
      if (psNonEmpty_(b.target)) link.target = b.target;
      if (psNonEmpty_(b.cta_href)) link.cta_href = b.cta_href;
      if (psNonEmpty_(b.cta_message)) link.cta_message = b.cta_message;
      return link;
    }

    if (b.type === 'banner') {
      var banner = {
        id: String(b.id || ''),
        type: 'banner',
        enabled: b.enabled !== false,
        title: String(b.title || ''),
        description: String(b.description || ''),
        image_url: psNullableString_(b.image_url),
        accent: psNonEmpty_(b.accent) ? b.accent : '#ef4444',
      };
      if (psNonEmpty_(b.cta_label)) banner.cta_label = b.cta_label;
      if (psNonEmpty_(b.cta_href)) banner.cta_href = b.cta_href;
      if (psNonEmpty_(b.cta_message)) banner.cta_message = b.cta_message;
      return banner;
    }

    if (b.type === 'product-carousel') {
      var carousel = {
        id: String(b.id || ''),
        type: 'product-carousel',
        enabled: b.enabled !== false,
        title: String(b.title || ''),
        subtitle: String(b.subtitle || ''),
      };
      if (psNonEmpty_(b.filter)) carousel.filter = b.filter;
      if (psNonEmpty_(b.category_filter)) carousel.category_filter = b.category_filter;
      if (b.max_items !== undefined && b.max_items !== null && b.max_items !== '') {
        carousel.max_items = Number(b.max_items);
      }
      if (psNonEmpty_(b.cta_label)) carousel.cta_label = b.cta_label;
      if (psNonEmpty_(b.cta_href)) carousel.cta_href = b.cta_href;
      return carousel;
    }

    if (b.type === 'video') {
      return {
        id: String(b.id || ''),
        type: 'video',
        enabled: b.enabled !== false,
        title: String(b.title || ''),
        provider: String(b.provider || 'tiktok'),
        video_id: String(b.video_id || ''),
        autoplay: b.autoplay === true,
        muted: b.muted === true,
        caption: String(b.caption || ''),
      };
    }

    if (b.type === 'divider') {
      return {
        id: String(b.id || ''),
        type: 'divider',
        enabled: b.enabled !== false,
        label: String(b.label || ''),
      };
    }

    var grid = {
      id: String(b.id || ''),
      type: 'gallery-grid',
      enabled: b.enabled !== false,
      title: String(b.title || ''),
    };
    if (b.max_items !== undefined && b.max_items !== null && b.max_items !== '') {
      grid.max_items = Number(b.max_items);
    }
    if (psNonEmpty_(b.cta_label)) grid.cta_label = b.cta_label;
    if (psNonEmpty_(b.cta_href)) grid.cta_href = b.cta_href;
    return grid;
  });

  return {
    meta: meta,
    blocks: blocks,
  };
}
