import type { Metadata } from 'next';
import Link from 'next/link';
import { DepartmentTiles } from '@/components/home/DepartmentTiles';
import { departments } from '@/lib/data/departments';
import '../storefront.css';

export const metadata: Metadata = { title: 'Shop by category | EkivaMart' };

export default function Categories() {
  return <div className="storefront-directory">
    <nav aria-label="Breadcrumb"><Link href="/">Home</Link> / Categories</nav>
    <div className="storefront-heading"><h1>Shop by category</h1>
      <Link href="/categories/shop" className="storefront-link">Shop all products</Link>
    </div>
    <DepartmentTiles names={departments} />
  </div>;
}
