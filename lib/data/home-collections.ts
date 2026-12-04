import { departmentSlug, departments } from './departments';

export const topDepartments = [
  'Fashion', 'Footwear', 'Bags & Luggage', 'Electronics',
  'Home & Kitchen', 'Groceries & Food', 'Beauty & Cosmetics', 'Baby Products',
];

const discColors = ['#f8d888', '#d8eada', '#f1d6e4', '#dde5fa', '#fbddc4', '#cfebe5', '#e8def9'];
const colorsBySlug = new Map(departments.map((name, index) =>
  [departmentSlug(name), discColors[index % discColors.length]]
));

export const departmentColor = (slug: string) => colorsBySlug.get(slug);
export const departmentArt = (slug: string) => '/images/category-collages/' + slug + '.webp';

interface CollectionTile { label: string; href: string; image: string }
export interface HomeCollection {
  slug: string;
  title: string;
  linkLabel: string;
  department: string;
  surface: string;
  artwork: string;
  tiles: CollectionTile[];
}

function department(label: string, slug: string): CollectionTile {
  return { label, href: '/categories/' + slug, image: departmentArt(slug) };
}

function appliance(label: string, query: string): CollectionTile {
  return {
    label, href: '/categories/shop?search=' + encodeURIComponent(query),
    image: '/images/appliances/' + query.replaceAll(' ', '-') + '.webp',
  };
}

export const homeCollections: HomeCollection[] = [
  {
    slug: 'appliances', title: 'Shop appliances', linkLabel: 'View all appliances',
    department: 'home-appliances', surface: '#f4eee3', artwork: departmentArt('home-appliances'),
    tiles: [
      appliance('Blenders', 'blender'), appliance('Air fryers', 'air fryer'),
      appliance('Microwaves', 'microwave'), appliance('Juicers', 'juicer'),
      appliance('Washing machines', 'washing machine'), appliance('Rice cookers', 'rice cooker'),
    ],
  },
  {
    slug: 'style', title: 'Find your style', linkLabel: 'Shop fashion',
    department: 'fashion', surface: '#f5eaf0', artwork: '/images/collections/style.webp',
    tiles: [department('Fashion', 'fashion'), department('Footwear', 'footwear'),
      department('Bags & luggage', 'bags-luggage'), department('Jewelry', 'jewelry-fashion-accessories')],
  },
  {
    slug: 'tech', title: 'Upgrade your tech', linkLabel: 'Shop electronics',
    department: 'electronics', surface: '#e8eff7', artwork: '/images/collections/audio.webp',
    tiles: [department('Mobile phones', 'mobile-phones-accessories'), department('Electronics', 'electronics'),
      department('Computers', 'computers-accessories'), department('Audio', 'audio-equipment')],
  },
  {
    slug: 'beauty', title: 'Beauty & care', linkLabel: 'Shop beauty',
    department: 'beauty-cosmetics', surface: '#f4eae5', artwork: departmentArt('beauty-cosmetics'),
    tiles: [department('Beauty', 'beauty-cosmetics'), department('Hair care', 'hair-care-extensions'),
      department('Personal care', 'personal-care')],
  },
  {
    slug: 'pantry', title: 'Stock up at home', linkLabel: 'Shop groceries',
    department: 'groceries-food', surface: '#eef0e1', artwork: '/images/collections/pantry.webp',
    tiles: [department('Groceries', 'groceries-food'), department('Home & kitchen', 'home-kitchen'),
      department('Home decor', 'home-decor')],
  },
  {
    slug: 'family', title: 'For the whole family', linkLabel: 'Shop toys',
    department: 'toys-games', surface: '#eeeaf5', artwork: departmentArt('baby-products'),
    tiles: [department('Baby products', 'baby-products'), department('Toys & games', 'toys-games'),
      department('Sports & fitness', 'sports-fitness'), department('Books & stationery', 'books-stationery')],
  },
];
