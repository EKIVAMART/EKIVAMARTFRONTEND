import { festiveSeason } from '@/lib/seasonal-theme';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { HomeCollection } from '@/lib/data/home-collections';

const festiveTitles: Record<string, string> = {
  fashion: 'Dress for the festivities',
  electronics: 'Tech gifts for Christmas',
};

export default function CollectionFeature({ collection }: { collection: HomeCollection }) {
  const { slug, title, linkLabel, artwork, surface, tiles } = collection;
  return (
    <section className="storefront-collection" id={'collection-' + slug} aria-labelledby={'title-' + slug}
      style={{ '--collection-color': surface, '--tile-count': tiles.length } as CSSProperties}>
      <div className="collection-intro">
        <div>
          <h2 id={'title-' + slug}>{(festiveSeason && festiveTitles[collection.department]) || title}</h2>
          <Link href={'/categories/' + collection.department}>{linkLabel}<ChevronRight size={16} aria-hidden="true" /></Link>
        </div>
        {!festiveSeason && <Image className="collection-cover" src={artwork} width={236} height={162}
          sizes="(min-width: 850px) 186px, 118px" alt="" />}
      </div>
      <ul className={'collection-tiles tiles-' + tiles.length}>
        {tiles.map(tile => <li key={tile.href}>
          <Link href={tile.href} prefetch={false}>
            <Image src={tile.image} alt="" width={144} height={112} sizes="(min-width: 850px) 135px, 26vw" />
            <span>{tile.label}</span>
          </Link>
        </li>)}
      </ul>
    </section>
  );
}
