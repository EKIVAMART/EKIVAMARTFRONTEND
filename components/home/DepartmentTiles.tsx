import Image from 'next/image';
import Link from 'next/link';
import { departments, departmentSlug } from '@/lib/data/departments';
import { departmentArt, departmentColor, topDepartments } from '@/lib/data/home-collections';
import MarketplaceRail from './CategoryRail';

const railDepartments = [...new Set([...topDepartments, ...departments])];

function DepartmentTile({ name, sizes, repeated = false }: {
  name: string;
  sizes: string;
  repeated?: boolean;
}) {
  const slug = departmentSlug(name);

  return (
    <Link
      href={'/categories/' + slug}
      prefetch={false}
      className={repeated ? 'ek-category-copy' : undefined}
      aria-hidden={repeated || undefined}
      tabIndex={repeated ? -1 : undefined}
    >
      <span className="department-art">
        <span aria-hidden="true" style={{ backgroundColor: departmentColor(slug) }} />
        <Image src={departmentArt(slug)} width={160} height={160} sizes={sizes} alt="" />
      </span>
      {name}
    </Link>
  );
}

export function DepartmentTiles({ names }: { names: string[] }) {
  return (
    <ul className="storefront-departments">
      {names.map(name => (
        <li key={departmentSlug(name)}>
          <DepartmentTile name={name} sizes="(min-width: 760px) 145px, 22vw" />
        </li>
      ))}
    </ul>
  );
}

export default function TopDepartments() {
  return (
    <MarketplaceRail
      id="top-departments"
      className="storefront-top"
      title="Shop top categories"
      href="/categories"
      linkLabel="All categories"
      loopCards={railDepartments.map(name => (
        <DepartmentTile key={departmentSlug(name)} name={name} sizes="(min-width: 760px) 145px, 125px" repeated />
      ))}
    >
      {railDepartments.map(name => (
        <DepartmentTile key={departmentSlug(name)} name={name} sizes="(min-width: 760px) 145px, 125px" />
      ))}
    </MarketplaceRail>
  );
}
