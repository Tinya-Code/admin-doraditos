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
    strict_schedule: s.strict_schedule !== false,
    google_maps: s.google_maps ?? '',
    geo: {
      lat: Number(s.geo?.lat ?? 0),
      lng: Number(s.geo?.lng ?? 0),
    },
    whatsapp: {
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
      description: seo.description ?? '',
      og_image: seo.og_image ? await resolveImage(seo.og_image, 'settings') : '',
    },
    whatsapp_contacts: (s.whatsapp?.contacts ?? []).map((c, idx) => ({
      id: c.id || slugifyId(c.label, `contacto-${idx + 1}`),
      label: c.label ?? '',
      role: c.role ?? 'orders',
      country_code: String(c.country_code ?? '51').replace(/\D/g, '') || '51',
      number: c.number ?? '',
      description: c.description ?? '',
      is_primary: c.is_primary === true || idx === 0,
      enabled: c.enabled !== false,
      message_template: c.message_template ?? '',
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

function slugifyId(value, fallback) {
  const s = String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || fallback;
}

export function transformCategories(rawMenu) {
  const blocks = rawMenu?.data?.blocks ?? [];
  const categories = [];

  for (const block of blocks) {
    const blockCats = Array.isArray(block.categories) ? block.categories : [];
    blockCats.forEach((cat, idx) => {
      categories.push(
        cleanObj({
          id: cat.id,
          name: cat.name ?? '',
          description: cat.description ?? '',
          block_id: cat.block_id ?? block.id ?? 'block-1',
          block_position: idx + 1,
          slug: cat.slug ?? '',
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
