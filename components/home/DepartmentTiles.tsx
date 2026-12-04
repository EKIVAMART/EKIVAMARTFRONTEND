import Image from 'next/image';
import Link from 'next/link';
import { departmentSlug } from '@/lib/data/departments';
import { departmentArt, departmentColor, topDepartments } from '@/lib/data/home-collections';

export function DepartmentTiles({ names }: { names: string[] }) {
  return (
    <ul className="storefront-departments">
      {names.map(name => {
        const slug = departmentSlug(name);
        return <li key={slug}>
          <Link href={'/categories/' + slug} prefetch={false}>
            <span className="department-art">
              <span aria-hidden="true" style={{ backgroundColor: departmentColor(slug) }} />
              <Image src={departmentArt(slug)} width={160} height={160}
                sizes="(min-width: 760px) 145px, 22vw" alt="" />
            </span>
            {name}
          </Link>
        </li>;
      })}
    </ul>
  );
}

export default function TopDepartments() {
  return (
    <section className="storefront-top" aria-labelledby="top-departments">
      <div className="storefront-heading">
        <h2 id="top-departments">Shop top categories</h2>
        <Link className="storefront-link" href="/categories">All categories</Link>
      </div>
      <DepartmentTiles names={topDepartments} />
    </section>
  );
}
