// scripts/lib/storefront-transformers.mjs
// Pure transformation functions from polleria-doraditos v2 JSON fixtures
// into doraditos-admin GAS resource payloads.

function cleanObj(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export async function transformSettings(raw, resolveImage) {
  const s = raw?.data ?? raw ?? {};
  const seo = s.seo ?? {};
  const jsonLd = seo.json_ld ?? {};

  return {
    name: s.name ?? '',
    slug: s.slug ?? '',
    phone: s.phone ?? '',
    address: s.address ?? '',
    timezone: s.timezone ?? 'America/Lima',
    currency: s.currency ?? 'PEN',
    language: s.language ?? 'es',
    payment_methods: Array.isArray(s.payment_methods) ? s.payment_methods : [],
    max_order_quantity: Number(s.max_order_quantity ?? 20),
    google_maps: s.google_maps ?? '',
    geo: {
      lat: Number(s.geo?.lat ?? 0),
      lng: Number(s.geo?.lng ?? 0),
    },
    whatsapp: {
      number: s.whatsapp?.number ?? s.phone ?? '',
      message_template: s.whatsapp?.message_template ?? '',
    },
    delivery: {
      enabled: Boolean(s.delivery?.enabled ?? true),
      fee: Number(s.delivery?.fee ?? 0),
      charge_delivery: Boolean(s.delivery?.charge_delivery ?? true),
    },
    social_media: {
      tiktok: s.social_media?.tiktok ?? '',
      instagram: s.social_media?.instagram ?? '',
      facebook: s.social_media?.facebook ?? '',
    },
    seo: {
      site_name: seo.site_name ?? s.name ?? '',
      title: seo.title ?? s.name ?? '',
      title_template: seo.title_template ?? '%s',
      description: seo.description ?? '',
      og_image: seo.og_image ? await resolveImage(seo.og_image, 'settings') : '',
      twitter_card: seo.twitter_card ?? 'summary_large_image',
      locale: seo.locale ?? 'es_PE',
      canonical_url: seo.canonical_url ?? '',
      json_ld_type: String(jsonLd['@type'] ?? 'Restaurant'),
      serves_cuisine: String(jsonLd.servesCuisine ?? 'Peruvian'),
      price_range: String(jsonLd.priceRange ?? '$$'),
    },
    whatsapp_contacts: (s.whatsapp?.contacts ?? []).map((c) => ({
      label: c.label ?? '',
      number: c.number ?? '',
      description: c.description ?? '',
    })),
    delivery_zones: (s.delivery?.zones ?? []).map((z) => ({
      id: z.id ?? '',
      name: z.name ?? '',
      fee: Number(z.fee ?? 0),
    })),
    business_hours: Object.entries(s.business_hours ?? {}).map(([day, val]) => ({
      day,
      isOpen: Boolean(val?.isOpen),
      open: String(val?.open ?? '00:00'),
      close: String(val?.close ?? '00:00'),
    })),
    tags: Array.isArray(s.tags) ? s.tags.map(String) : [],
    seo_keywords: Array.isArray(seo.keywords) ? seo.keywords.map(String) : [],
  };
}

export function transformCategories(rawMenu) {
  const blocks = rawMenu?.data?.blocks ?? [];
  const categories = [];

  for (const block of blocks) {
    const blockCats = Array.isArray(block.categories) ? block.categories : [];
    blockCats.forEach((cat, idx) => {
      const card = cat.card ?? {};
      categories.push(
        cleanObj({
          id: cat.id,
          name: cat.name ?? '',
          description: cat.description ?? '',
          block_id: cat.block_id ?? block.id ?? 'block-1',
          block_position: idx + 1,
          slug: cat.slug ?? '',
          card: {
            flat_with_image: card['flat-with-image'] ?? '',
            flat_no_image: card['flat-no-image'] ?? '',
            range_with_image: card['range-with-image'] ?? '',
            range_no_image: card['range-no-image'] ?? '',
          },
          seo: {
            title: cat.seo?.title ?? '',
            description: cat.seo?.description ?? '',
          },
          active: true,
        }),
      );
    });
  }

  return categories;
}

export async function transformProducts(rawMenu, resolveImage) {
  const blocks = rawMenu?.data?.blocks ?? [];
  const products = [];

  for (const block of blocks) {
    for (const cat of block.categories ?? []) {
      for (const p of cat.products ?? []) {
        const range = p.price_range ?? null;
        const imageUrl = p.image?.url ? await resolveImage(p.image.url, 'products') : '';
        products.push(
          cleanObj({
            id: p.id,
            name: p.name ?? '',
            description: p.description ?? '',
            category_id: p.category_id ?? cat.id,
            image_url: imageUrl,
            image_alt: p.image?.alt ?? '',
            cloudinary_id: p.image?.cloudinary_id ?? '',
            price: Number(p.price ?? 0),
            qty_label: p.qty_label ?? '',
            is_recommended: Boolean(p.is_recommended),
            is_hidden: Boolean(p.is_hidden),
            price_range_id: range?.id ?? '',
            price_range_name: range?.name ?? '',
            units_label_one: range?.units_label?.one ?? '',
            units_label_other: range?.units_label?.other ?? '',
            price_range_entries: Array.isArray(range?.entries)
              ? range.entries.map((e) => ({
                  qty: Number(e.qty),
                  price: Number(e.price),
                  bonus: e.bonus !== undefined && e.bonus !== null ? String(e.bonus) : '',
                  label: e.label ?? '',
                }))
              : [],
            slug: p.slug ?? '',
            seo: {
              title: p.seo?.title ?? '',
              description: p.seo?.description ?? '',
            },
            active: true,
          }),
        );
      }
    }
  }

  return products;
}

export async function transformCombos(rawCombos, resolveImage) {
  const items = rawCombos?.data ?? [];
  const out = [];

  for (const c of items) {
    out.push({
      id: c.id,
      name: c.name ?? '',
      description: c.description ?? '',
      image_url: await resolveImage(c.image?.url ?? '', 'combos'),
      image_alt: c.image?.alt ?? '',
      includes: Array.isArray(c.includes) ? c.includes.map(String) : [],
      price: Number(c.price ?? 0),
      price_before: c.price_before !== null && c.price_before !== undefined ? Number(c.price_before) : '',
      card: c.card ?? 'combo-card-pizza',
      slug: c.slug ?? '',
      seo: {
        title: c.seo?.title ?? '',
        description: c.seo?.description ?? '',
      },
      active: true,
    });
  }

  return out;
}

export async function transformPromotions(rawPromotions, resolveImage) {
  const items = rawPromotions?.data ?? [];
  const out = [];

  for (const p of items) {
    out.push({
      id: p.id,
      slug: p.slug ?? '',
      name: p.name ?? '',
      description: p.description ?? '',
      image_url: await resolveImage(p.image?.url ?? '', 'promotions'),
      image_alt: p.image?.alt ?? '',
      includes: Array.isArray(p.includes) ? p.includes.map(String) : [],
      price: Number(p.price ?? 0),
      price_before: p.price_before !== null && p.price_before !== undefined ? Number(p.price_before) : '',
      valid_until: p.valid_until ?? '',
      card: p.card ?? 'promotion-card-pizza',
      seo: {
        title: p.seo?.title ?? '',
        description: p.seo?.description ?? '',
      },
      active: true,
    });
  }

  return out;
}

export async function transformGallery(rawGallery, resolveImage) {
  const items = rawGallery?.data ?? [];
  const out = [];

  for (const g of items) {
    const type = g.type ?? 'image';
    out.push({
      id: g.id,
      title: g.title ?? '',
      category: g.category ?? 'General',
      type,
      image_url: type === 'image' && g.url ? await resolveImage(g.url, 'gallery') : '',
      media_url: type !== 'image' ? (g.url ?? '') : '',
      poster: type === 'video' && g.poster ? await resolveImage(g.poster, 'gallery') : '',
      embed_html: g.embed_html ?? '',
      aspect_ratio: g.aspect_ratio ?? '',
      alt: g.alt ?? g.title ?? '',
      description: g.description ?? '',
      active: true,
    });
  }

  return out;
}

export async function transformFlyers(rawFlyers, resolveImage) {
  const items = [];
  for (const item of rawFlyers?.items ?? []) {
    items.push({
      id: item.id ?? '',
      title: item.title ?? '',
      image: await resolveImage(item.image ?? '', 'flyers'),
      alt: item.alt ?? '',
      link: item.link ?? '',
    });
  }

  return {
    enabled: Boolean(rawFlyers?.enabled ?? true),
    delay_seconds: Number(rawFlyers?.delay_seconds ?? 5),
    show_once_per_session: Boolean(rawFlyers?.show_once_per_session ?? true),
    items,
  };
}

export async function transformEnlaces(rawEnlaces, resolveImage) {
  const meta = rawEnlaces?.meta ?? {};
  const blocks = [];

  for (const b of rawEnlaces?.blocks ?? []) {
    const type = b.type ?? 'link';
    blocks.push({
      id: b.id ?? '',
      type,
      enabled: Boolean(b.enabled ?? true),
      style: type === 'link' ? (b.style || 'default') : '',
      label: b.label ?? '',
      sublabel: b.sublabel ?? '',
      icon: type === 'link' ? (b.icon || 'whatsapp') : '',
      color: type === 'link' ? (b.color || 'default') : '',
      href: b.href ?? '',
      target: type === 'link' ? (b.target || '_self') : '',
      title: b.title ?? '',
      subtitle: b.subtitle ?? '',
      description: b.description ?? '',
      image_url: b.image_url ? await resolveImage(b.image_url, 'enlaces') : '',
      accent: b.accent ?? (type === 'banner' ? '#ef4444' : ''),
      cta_label: b.cta_label ?? '',
      cta_href: b.cta_href ?? '',
      cta_message: b.cta_message ?? '',
      filter:
        type === 'product-carousel'
          ? b.filter || (b.category_filter ? 'category' : 'recommended')
          : '',
      category_filter: b.category_filter ?? '',
      max_items: b.max_items ?? '',
      provider: type === 'video' ? (b.provider || 'tiktok') : '',
      video_id: b.video_id ?? '',
      autoplay: b.autoplay ?? false,
      muted: b.muted ?? false,
      caption: b.caption ?? '',
    });
  }

  return {
    meta: {
      title: meta.title ?? '',
      tagline: meta.tagline ?? '',
      logo_url: meta.logo_url ? await resolveImage(meta.logo_url, 'enlaces') : '',
      theme: meta.theme ?? 'light',
    },
    blocks,
  };
}
