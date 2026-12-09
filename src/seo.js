export const publicSiteOrigin = (import.meta.env.VITE_SITE_ORIGIN || 'https://foodwell.r18productionbusiness.workers.dev').replace(/\/+$/, '')

const pageCopy = {
  '/': {
    en: ['Find restaurants near you | FoodWell', 'Discover restaurants in Bangladesh, browse menus and reviews, and order pickup, delivery or dine-in from local stores.'],
    bn: ['কাছের রেস্টুরেন্ট খুঁজুন | FoodWell', 'বাংলাদেশের কাছের রেস্টুরেন্ট, মেনু ও রিভিউ খুঁজে পিকআপ, ডেলিভারি বা ডাইন-ইন অর্ডার করুন।'],
  },
  '/for-store-owners': {
    en: ['Restaurant POS & management software | FoodWell', 'Manage restaurant POS, online orders, menus, branches, staff and sales reports in one workspace built for Bangladesh.'],
    bn: ['রেস্টুরেন্ট POS ও পরিচালনা সফটওয়্যার | FoodWell', 'বাংলাদেশের রেস্টুরেন্টের POS, অনলাইন অর্ডার, মেনু, শাখা, কর্মী ও বিক্রির রিপোর্ট এক জায়গায় পরিচালনা করুন।'],
  },
  '/plans': {
    en: ['Restaurant software plans and pricing | FoodWell', 'Compare FoodWell restaurant POS and online ordering plans, pricing, branch limits and team features.'],
    bn: ['রেস্টুরেন্ট সফটওয়্যারের প্ল্যান ও মূল্য | FoodWell', 'FoodWell POS ও অনলাইন অর্ডারের প্ল্যান, মূল্য, শাখা এবং কর্মী সুবিধা তুলনা করুন।'],
  },
  '/contact': {
    en: ['Contact FoodWell restaurant support', 'Contact FoodWell for restaurant POS, online ordering, account and subscription support in Bangladesh.'],
    bn: ['FoodWell-এর সঙ্গে যোগাযোগ', 'বাংলাদেশে রেস্টুরেন্ট POS, অনলাইন অর্ডার, অ্যাকাউন্ট ও সাবস্ক্রিপশন সহায়তার জন্য FoodWell-এর সঙ্গে যোগাযোগ করুন।'],
  },
  '/faq': {
    en: ['FoodWell frequently asked questions', 'Answers about finding restaurants, opening a store, subscriptions, ordering, ratings and FoodWell support.'],
    bn: ['FoodWell-এর সাধারণ প্রশ্নোত্তর', 'রেস্টুরেন্ট খোঁজা, স্টোর খোলা, সাবস্ক্রিপশন, অর্ডার, রেটিং ও সহায়তা বিষয়ে উত্তর।'],
  },
  '/tutorial': {
    en: ['FoodWell restaurant tutorials and help', 'Watch FoodWell tutorials for restaurant owners and teams using menus, orders, branches and POS tools.'],
    bn: ['FoodWell টিউটোরিয়াল ও সহায়িকা', 'মেনু, অর্ডার, শাখা ও POS ব্যবহারে রেস্টুরেন্ট মালিক ও কর্মীদের জন্য FoodWell টিউটোরিয়াল দেখুন।'],
  },
  '/help': {
    en: ['FoodWell restaurant tutorials and help', 'Watch FoodWell tutorials for restaurant owners and teams using menus, orders, branches and POS tools.'],
    bn: ['FoodWell টিউটোরিয়াল ও সহায়িকা', 'মেনু, অর্ডার, শাখা ও POS ব্যবহারে রেস্টুরেন্ট মালিক ও কর্মীদের জন্য FoodWell টিউটোরিয়াল দেখুন।'],
  },
  '/terms': {
    en: ['FoodWell terms and conditions', 'Review the terms for using FoodWell restaurant management, online ordering and subscription services.'],
    bn: ['FoodWell ব্যবহারের শর্তাবলী', 'FoodWell রেস্টুরেন্ট পরিচালনা, অনলাইন অর্ডার ও সাবস্ক্রিপশন ব্যবহারের শর্ত পড়ুন।'],
  },
  '/privacy': {
    en: ['FoodWell privacy policy', 'Learn how FoodWell handles account, restaurant, order and service information.'],
    bn: ['FoodWell গোপনীয়তা নীতি', 'FoodWell কীভাবে অ্যাকাউন্ট, রেস্টুরেন্ট, অর্ডার ও সেবার তথ্য ব্যবহার করে তা জানুন।'],
  },
  '/refund': {
    en: ['FoodWell refund policy', 'Read FoodWell subscription and service refund terms before making a payment.'],
    bn: ['FoodWell রিফান্ড নীতি', 'পেমেন্টের আগে FoodWell সাবস্ক্রিপশন ও সেবার রিফান্ড নীতি পড়ুন।'],
  },
}

function organizationSchema() {
  return {
    '@type': 'Organization',
    name: 'FoodWell',
    url: `${publicSiteOrigin}/`,
    logo: `${publicSiteOrigin}/foodwell-icon.svg`,
  }
}

export function getPageMetadata(pathname, language) {
  const isPrivate = /^\/(owner|admin|staff|customer\/profile|login|signup)(\/|$)/.test(pathname)
  const [title, description] = pageCopy[pathname]?.[language === 'bn' ? 'bn' : 'en']
    || ['FoodWell restaurant platform', 'FoodWell restaurant POS, online stores and ordering in Bangladesh.']
  const isProductPage = pathname === '/for-store-owners' || pathname === '/plans'
  return {
    title,
    description,
    robots: isPrivate ? 'noindex,nofollow' : 'index,follow,max-image-preview:large',
    structuredData: {
      '@context': 'https://schema.org',
      '@graph': [
        organizationSchema(),
        ...(isProductPage ? [{
          '@type': 'SoftwareApplication',
          name: 'FoodWell Restaurant POS',
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web',
          url: `${publicSiteOrigin}${pathname}`,
          description,
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'BDT' },
        }] : []),
      ],
    },
  }
}

export function applyPageMetadata({ pathname, title, description, robots, structuredData, image, language }) {
  const canonicalUrl = new URL(pathname || '/', publicSiteOrigin).href
  document.title = title
  document.documentElement.lang = language === 'bn' ? 'bn' : 'en'
  const setMeta = (selector, attribute, value, content) => {
    let node = document.head.querySelector(selector)
    if (!node) {
      node = document.createElement('meta')
      node.setAttribute(attribute, value)
      document.head.append(node)
    }
    node.content = content
  }
  setMeta('meta[name="description"]', 'name', 'description', description)
  setMeta('meta[name="robots"]', 'name', 'robots', robots)
  setMeta('meta[property="og:title"]', 'property', 'og:title', title)
  setMeta('meta[property="og:description"]', 'property', 'og:description', description)
  setMeta('meta[property="og:type"]', 'property', 'og:type', 'website')
  setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl)
  if (image) setMeta('meta[property="og:image"]', 'property', 'og:image', image)
  else document.head.querySelector('meta[property="og:image"]')?.remove()
  setMeta('meta[name="twitter:card"]', 'name', 'twitter:card', image ? 'summary_large_image' : 'summary')
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title)
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description)

  let canonical = document.head.querySelector('link[rel="canonical"]')
  if (!canonical) {
    canonical = document.createElement('link')
    canonical.rel = 'canonical'
    document.head.append(canonical)
  }
  canonical.href = canonicalUrl

  let schema = document.head.querySelector('#foodwell-page-schema')
  if (!schema) {
    schema = document.createElement('script')
    schema.id = 'foodwell-page-schema'
    schema.type = 'application/ld+json'
    document.head.append(schema)
  }
  schema.textContent = JSON.stringify(structuredData).replace(/</g, '\\u003c')
}

export function createRestaurantSchema(restaurant, menu, pathname) {
  const address = {
    '@type': 'PostalAddress',
    addressCountry: 'BD',
    ...(restaurant.detail_location || restaurant.address ? { streetAddress: restaurant.detail_location || restaurant.address } : {}),
    ...(restaurant.district ? { addressLocality: restaurant.district } : {}),
    ...(restaurant.division ? { addressRegion: restaurant.division } : {}),
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: restaurant.name,
    url: new URL(pathname, publicSiteOrigin).href,
    description: restaurant.description || `Browse the menu and order from ${restaurant.name} on FoodWell.`,
    address,
    ...(restaurant.phone ? { telephone: restaurant.phone } : {}),
    ...(restaurant.logo_path ? { image: new URL(restaurant.logo_path, publicSiteOrigin).href } : {}),
    hasMenu: {
      '@type': 'Menu',
      hasMenuSection: [...new Set(menu.map((item) => item.category))].map((category) => ({
        '@type': 'MenuSection',
        name: category,
        hasMenuItem: menu.filter((item) => item.category === category).map((item) => ({
          '@type': 'MenuItem',
          name: item.name,
          description: item.description || undefined,
          offers: {
            '@type': 'Offer',
            price: String(item.price),
            priceCurrency: 'BDT',
            availability: item.is_available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          },
        })),
      })),
    },
  }
}
