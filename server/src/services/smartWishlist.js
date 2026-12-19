/**
 * Smart Wishlist Engine — discovers curated gift ideas that respect an event's
 * gift budget and match user interests, tags, and preferred categories.
 */

const CATALOG = [
  {
    id: 'sw-01',
    title: 'Ceramic Pour-Over Coffee Dripper',
    category: 'Home & Kitchen',
    basePriceUsd: 18,
    tags: ['coffee', 'kitchen', 'cozy', 'morning', 'minimalist'],
    description: 'Hand-glazed stoneware dripper ideal for slow weekend mornings.',
  },
  {
    id: 'sw-02',
    title: 'Spiced Cedar & Pine Soy Candle',
    category: 'Cozy Living',
    basePriceUsd: 15,
    tags: ['candle', 'home', 'winter', 'relax', 'cozy', 'fragrance'],
    description: 'Clean-burning 40-hour seasonal candle in an amber glass jar.',
  },
  {
    id: 'sw-03',
    title: 'Hardcover Pocket Field Notebook Set',
    category: 'Books & Stationery',
    basePriceUsd: 14,
    tags: ['journal', 'writing', 'desk', 'office', 'stationery', 'minimalist'],
    description: 'Thread-bound dotted notebooks with archival fountain-pen-friendly paper.',
  },
  {
    id: 'sw-04',
    title: 'Artisan Single-Origin Hot Cocoa Tin',
    category: 'Food & Drink',
    basePriceUsd: 16,
    tags: ['chocolate', 'drink', 'cozy', 'sweet', 'foodie', 'winter'],
    description: 'Rich stone-ground dark cocoa flakes blended with a hint of sea salt.',
  },
  {
    id: 'sw-05',
    title: 'Merino Blend Ribbed Beanie',
    category: 'Fashion & Wearables',
    basePriceUsd: 24,
    tags: ['winter', 'outdoor', 'warm', 'style', 'travel', 'fashion'],
    description: 'Soft breathable knit hat suited for chilly commutes and weekend hikes.',
  },
  {
    id: 'sw-06',
    title: 'Stainless Steel Insulated Travel Tumbler',
    category: 'Tech & Everyday',
    basePriceUsd: 22,
    tags: ['coffee', 'travel', 'office', 'eco', 'commute', 'fitness'],
    description: 'Leak-proof double-wall tumbler that keeps drinks hot for 8 hours.',
  },
  {
    id: 'sw-07',
    title: 'Compact Card Game Night Edition',
    category: 'Games & Fun',
    basePriceUsd: 17,
    tags: ['games', 'friends', 'party', 'fun', 'family', 'travel'],
    description: 'Fast-paced strategy card game designed for 2–6 players in 20 minutes.',
  },
  {
    id: 'sw-08',
    title: 'Matcha Whisk & Bamboo Scoop Kit',
    category: 'Food & Drink',
    basePriceUsd: 21,
    tags: ['tea', 'matcha', 'kitchen', 'wellness', 'morning', 'foodie'],
    description: 'Handcrafted bamboo whisk with measuring scoop for café-style matcha at home.',
  },
  {
    id: 'sw-09',
    title: 'Braided Magnetic Cable Organizer',
    category: 'Tech & Everyday',
    basePriceUsd: 12,
    tags: ['tech', 'desk', 'office', 'minimalist', 'travel', 'gadget'],
    description: 'Weighted desktop organizer that keeps charging cables tidy and accessible.',
  },
  {
    id: 'sw-10',
    title: 'Botanical Hand Cream Trio',
    category: 'Wellness & Self-Care',
    basePriceUsd: 19,
    tags: ['wellness', 'skincare', 'winter', 'self-care', 'gift set', 'cozy'],
    description: 'Shea-butter moisturizers infused with eucalyptus, bergamot, and oat.',
  },
  {
    id: 'sw-11',
    title: 'Espresso Tasting Glass Pair',
    category: 'Home & Kitchen',
    basePriceUsd: 26,
    tags: ['coffee', 'kitchen', 'glassware', 'minimalist', 'home'],
    description: 'Borosilicate double-walled glasses that showcase crema and stay cool to hold.',
  },
  {
    id: 'sw-12',
    title: '1000-Piece Vintage Botanical Puzzle',
    category: 'Games & Fun',
    basePriceUsd: 23,
    tags: ['puzzle', 'cozy', 'relax', 'family', 'art', 'home'],
    description: 'Matte-finish illustrated puzzle printed with recycled soy-based inks.',
  },
  {
    id: 'sw-13',
    title: 'Linen Table Runner — Forest Sage',
    category: 'Cozy Living',
    basePriceUsd: 28,
    tags: ['home', 'dining', 'host', 'kitchen', 'minimalist', 'cozy'],
    description: 'Stonewashed European flax runner for effortless holiday gatherings.',
  },
  {
    id: 'sw-14',
    title: 'Leather Luggage Tag & Passport Sleeve',
    category: 'Travel & Outdoors',
    basePriceUsd: 32,
    tags: ['travel', 'adventure', 'minimalist', 'style', 'leather'],
    description: 'Full-grain stitched travel duo that ages beautifully with every trip.',
  },
  {
    id: 'sw-15',
    title: 'Smart LED Warm Reading Clip Light',
    category: 'Books & Stationery',
    basePriceUsd: 18,
    tags: ['books', 'reading', 'tech', 'cozy', 'travel', 'gadget'],
    description: 'Rechargeable amber-spectrum book light with three gentle brightness modes.',
  },
  {
    id: 'sw-16',
    title: 'Infused Olive Oil & Spice Dipping Set',
    category: 'Food & Drink',
    basePriceUsd: 30,
    tags: ['cooking', 'foodie', 'kitchen', 'host', 'gourmet'],
    description: 'Cold-pressed rosemary oil paired with flaky herb finishing salts.',
  },
  {
    id: 'sw-17',
    title: 'Weighted Lavender Eye Pillow',
    category: 'Wellness & Self-Care',
    basePriceUsd: 20,
    tags: ['wellness', 'sleep', 'relax', 'self-care', 'cozy', 'yoga'],
    description: 'Soft organic cotton mask filled with flaxseed and dried lavender buds.',
  },
  {
    id: 'sw-18',
    title: 'Cast-Iron Mini Skillet & Cookie Mix',
    category: 'Home & Kitchen',
    basePriceUsd: 25,
    tags: ['baking', 'dessert', 'kitchen', 'cozy', 'sweet', 'foodie'],
    description: 'Individual-sized oven-safe skillet for warm gooey skillet cookies.',
  },
  {
    id: 'sw-19',
    title: 'Wireless Bluetooth Shower Speaker',
    category: 'Tech & Everyday',
    basePriceUsd: 29,
    tags: ['music', 'tech', 'gadget', 'travel', 'fun'],
    description: 'Water-resistant compact speaker with crisp acoustics and suction mount.',
  },
  {
    id: 'sw-20',
    title: 'Pocket Herb Garden Grow Kit',
    category: 'Cozy Living',
    basePriceUsd: 16,
    tags: ['plants', 'gardening', 'kitchen', 'eco', 'home', 'cooking'],
    description: 'Windowsill starter pots with basil, mint, and thyme heirloom seeds.',
  },
  {
    id: 'sw-21',
    title: 'Brass Mechanical Pen',
    category: 'Books & Stationery',
    basePriceUsd: 38,
    tags: ['office', 'desk', 'writing', 'minimalist', 'luxury', 'stationery'],
    description: 'Solid machined brass pen with smooth gel ink refill and balanced grip.',
  },
  {
    id: 'sw-22',
    title: 'Merino Wool Lounge Socks (2-Pack)',
    category: 'Fashion & Wearables',
    basePriceUsd: 27,
    tags: ['cozy', 'winter', 'warm', 'fashion', 'home', 'comfort'],
    description: 'Cushioned itch-free cabin socks crafted for cold winter evenings.',
  },
  {
    id: 'sw-23',
    title: 'Japanese Loose-Leaf Tea Flight',
    category: 'Food & Drink',
    basePriceUsd: 34,
    tags: ['tea', 'foodie', 'wellness', 'relax', 'gift set', 'gourmet'],
    description: 'Curated tins of sencha, roasted hojicha, and yuzu green tea.',
  },
  {
    id: 'sw-24',
    title: 'Polarized Retro Sunglasses',
    category: 'Fashion & Wearables',
    basePriceUsd: 35,
    tags: ['style', 'travel', 'outdoor', 'fashion', 'adventure'],
    description: 'Lightweight acetate frames with UV400 protection and hard case.',
  },
  {
    id: 'sw-25',
    title: 'Electric Milk Frother Wand',
    category: 'Home & Kitchen',
    basePriceUsd: 13,
    tags: ['coffee', 'tea', 'kitchen', 'morning', 'gadget'],
    description: 'USB-C rechargeable whisk for silky lattes, matcha, and hot chocolate.',
  },
  {
    id: 'sw-26',
    title: 'Aromatherapy Shower Steamers (6-Pack)',
    category: 'Wellness & Self-Care',
    basePriceUsd: 14,
    tags: ['spa', 'wellness', 'self-care', 'relax', 'fragrance', 'winter'],
    description: 'Fizzing eucalyptus and peppermint tablets that turn showers into a spa.',
  },
  {
    id: 'sw-27',
    title: 'Foldable Daypack (18L)',
    category: 'Travel & Outdoors',
    basePriceUsd: 36,
    tags: ['travel', 'hiking', 'outdoor', 'adventure', 'fitness', 'eco'],
    description: 'Ultra-light water-resistant backpack that packs down into its own pocket.',
  },
  {
    id: 'sw-28',
    title: 'Hardcover Modern Cookbook',
    category: 'Books & Stationery',
    basePriceUsd: 31,
    tags: ['cooking', 'books', 'foodie', 'kitchen', 'home'],
    description: 'One-pot seasonal recipes photographed in rich editorial detail.',
  },
  {
    id: 'sw-29',
    title: 'Hand-Painted Ornament Keepsake',
    category: 'Cozy Living',
    basePriceUsd: 11,
    tags: ['holiday', 'winter', 'home', 'cozy', 'art', 'christmas'],
    description: 'Artisan glass bauble painted in forest green, cream, and brushed gold.',
  },
  {
    id: 'sw-30',
    title: 'Desk Succulent & Ceramic Planter',
    category: 'Cozy Living',
    basePriceUsd: 15,
    tags: ['plants', 'desk', 'office', 'home', 'minimalist'],
    description: 'Low-maintenance matte planter with drainage tray for home or office desks.',
  },
  {
    id: 'sw-31',
    title: 'Craft Espresso Bean Subscription Box',
    category: 'Food & Drink',
    basePriceUsd: 48,
    tags: ['coffee', 'gourmet', 'foodie', 'morning', 'luxury'],
    description: 'Two small-batch roaster bags with tasting notes and brew guide.',
  },
  {
    id: 'sw-32',
    title: 'Chunky Knit Throw Blanket',
    category: 'Cozy Living',
    basePriceUsd: 55,
    tags: ['cozy', 'winter', 'home', 'comfort', 'luxury', 'relax'],
    description: 'Breathable cotton-chenille throw in warm cream for movie nights.',
  },
  {
    id: 'sw-33',
    title: 'Portable Espresso Press',
    category: 'Travel & Outdoors',
    basePriceUsd: 62,
    tags: ['coffee', 'travel', 'camping', 'outdoor', 'gadget', 'luxury'],
    description: 'Hand-powered brewer for rich espresso anywhere without electricity.',
  },
  {
    id: 'sw-34',
    title: 'Custom Soundwave Art Print',
    category: 'Books & Stationery',
    basePriceUsd: 45,
    tags: ['music', 'art', 'home', 'minimalist', 'sentimental', 'luxury'],
    description: 'Museum-grade framed print styled from a favorite song or voice note.',
  },
  {
    id: 'sw-35',
    title: 'Cashmere-Blend Scarf',
    category: 'Fashion & Wearables',
    basePriceUsd: 68,
    tags: ['winter', 'fashion', 'warm', 'style', 'luxury'],
    description: 'Feather-soft oversized scarf in classic evergreen tartan.',
  },
  {
    id: 'sw-36',
    title: 'Analog Instant Camera Mini',
    category: 'Tech & Everyday',
    basePriceUsd: 78,
    tags: ['photography', 'travel', 'fun', 'friends', 'party', 'luxury'],
    description: 'Point-and-shoot instant film camera with built-in selfie mirror.',
  },
];

// Simple approximate conversion rates purely for smart budget scaling (no external API needed)
const CURRENCY_SCALE = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  INR: 83,
  CAD: 1.38,
  AUD: 1.52,
};

function roundPrice(value, currency) {
  if (currency === 'INR') {
    return Math.round(value / 50) * 50;
  }
  return Math.round(value);
}

export function getSmartWishlistCategories() {
  return [...new Set(CATALOG.map((item) => item.category))].sort();
}

export function getSmartWishlistSuggestions({
  budget = 30,
  currency = 'USD',
  category = '',
  query = '',
  limit = 12,
}) {
  const rate = CURRENCY_SCALE[currency] || 1;
  const numericBudget = Math.max(1, Number(budget) || 30);
  const q = String(query || '').trim().toLowerCase();
  const cat = String(category || '').trim().toLowerCase();

  const scaled = CATALOG.map((item) => {
    const estimatedPrice = roundPrice(item.basePriceUsd * rate, currency);
    const budgetRatio = estimatedPrice / numericBudget;

    // Score relevance: prefer items comfortably inside budget (45%-98% of max)
    let score = 0;
    if (estimatedPrice <= numericBudget) {
      score += 50;
      if (budgetRatio >= 0.45 && budgetRatio <= 0.98) score += 20;
    }

    if (cat && item.category.toLowerCase() === cat) score += 35;
    let queryMatched = !q;
    if (q) {
      const hay = `${item.title} ${item.category} ${item.description} ${item.tags.join(' ')}`.toLowerCase();
      if (hay.includes(q)) {
        score += 45;
        queryMatched = true;
      } else {
        const terms = q.split(/\s+/).filter(Boolean);
        const hits = terms.filter((t) => hay.includes(t)).length;
        if (hits > 0) {
          score += hits * 18;
          queryMatched = true;
        }
      }
    }

    return {
      id: item.id,
      title: item.title,
      category: item.category,
      estimatedPrice,
      currency,
      tags: item.tags,
      description: item.description,
      budgetFit:
        budgetRatio <= 0.5
          ? 'Stocking Stuffer'
          : budgetRatio <= 0.85
          ? 'Sweet Spot'
          : 'Near Budget Cap',
      matchScore: score,
      withinBudget: estimatedPrice <= numericBudget,
      queryMatched,
    };
  });

  // Always filter to strictly within budget (plus if a user's budget is super tiny, keep closest options marked honestly)
  let matches = scaled.filter((item) => item.withinBudget);

  if (cat) {
    matches = matches.filter((item) => item.category.toLowerCase() === cat);
  }

  if (q) {
    matches = matches.filter((item) => item.queryMatched);
  }

  matches.sort((a, b) => b.matchScore - a.matchScore || Math.abs(numericBudget * 0.78 - a.estimatedPrice) - Math.abs(numericBudget * 0.78 - b.estimatedPrice));

  const toPublic = ({ queryMatched, ...item }) => item;

  // If ultra-low budget returns nothing, offer scaled thoughtful DIY/low-cost ideas
  if (matches.length === 0 && !q && !cat) {
    const budgetFriendly = scaled
      .sort((a, b) => a.estimatedPrice - b.estimatedPrice)
      .slice(0, Math.min(limit, 4))
      .map(toPublic);
    return {
      suggestions: budgetFriendly,
      categories: getSmartWishlistCategories(),
      note: 'Showing the closest affordable ideas near your budget.',
    };
  }

  return {
    suggestions: matches.slice(0, limit).map(toPublic),
    categories: getSmartWishlistCategories(),
    note: null,
  };
}
