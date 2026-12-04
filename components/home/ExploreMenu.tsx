'use client';

import Link from 'next/link';
import { ChevronDown, Compass } from '@/components/ui/platform-icons';
import { GraduationCapIcon, NewspaperClippingIcon, SealCheckIcon, StorefrontIcon } from '@phosphor-icons/react';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

const destinations = [
  { href: '/ambassador', label: 'Student Ambassador programme', Icon: GraduationCapIcon },
  { href: '/stores', label: 'Featured stores', Icon: StorefrontIcon },
  { href: '/why-ekivamart', label: 'Why shop with EkivaMart?', Icon: SealCheckIcon },
  { href: '/blog', label: 'Blog', Icon: NewspaperClippingIcon },
];

export function ExploreLinks({ onSelect }: { onSelect: () => void }) {
  const pathname = usePathname();
  return destinations.map(({ href, label, Icon }) => (
    <Link key={href} href={href} className="ek-explore-link" onClick={onSelect}
      aria-current={pathname === href || pathname.startsWith(href + '/') ? 'page' : undefined}>
      <Icon className="ek-explore-icon" size={22} weight="duotone" aria-hidden="true" />
      <span>{label}</span>
    </Link>
  ));
}

export default function ExploreMenu() {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function closeOutside(event: PointerEvent) {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
    }
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, []);
  return <details ref={menu} className="ek-explore-menu" onKeyDown={event => {
    if (event.key === 'Escape' && menu.current?.open) {
      menu.current.open = false;
      menu.current.querySelector('summary')?.focus();
    }
  }}>
    <summary className="ek-market-nav-item">
      <Compass size={16} aria-hidden="true" />
      <span>Explore<span className="ek-market-nav-wide"> EkivaMart</span></span>
      <ChevronDown className="ek-explore-chevron" size={13} aria-hidden="true" />
    </summary>
    <div className="ek-explore-links">
      <ExploreLinks onSelect={() => { if (menu.current) menu.current.open = false; }} />
    </div>
  </details>;
}
