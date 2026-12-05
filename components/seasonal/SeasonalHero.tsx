import Image from 'next/image';
import Link from 'next/link';

export default function SeasonalHero() {
  return (
    <section className="season-hero" aria-labelledby="hero-title">
      <Image className="season-hero-art" src="/seasonal/holiday.webp" fill priority
        sizes="(max-width: 1360px) 100vw, 1296px" alt="" />
      <div className="season-hero-copy">
        <h1 id="hero-title">Compliments of<br /><em>the Season</em></h1>
        <p>Warm wishes from all of us at EkivaMart.</p>
        <Link href="/deals">Explore discounts</Link>
      </div>
    </section>
  );
}
