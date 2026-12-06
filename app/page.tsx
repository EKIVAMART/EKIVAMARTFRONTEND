import { festiveSeason } from '@/lib/seasonal-theme';
import SeasonalHero from '@/components/seasonal/SeasonalHero';
import HeroRotation from '@/components/home/HeroRotation';
import Image from 'next/image';
import Link from 'next/link';
import { DiAndroid } from 'react-icons/di';
import { FaApple } from 'react-icons/fa6';
import AppScreenPreview from '@/components/home/AppScreenPreview';
import TopDepartments from '@/components/home/DepartmentTiles';
import HomeProducts from '@/components/home/HomeProducts';
import Newsletter from '@/components/home/Newsletter';

import './storefront.css';

export const revalidate = 60;

export default function Home(){return <div className="ek-home">
  <HeroRotation seasonalSlide={festiveSeason ? <SeasonalHero /> : undefined}>
    <section className="ek-hero" aria-labelledby="hero-title">
      <div className="ek-hero-copy">
        <span className="ek-kicker">The marketplace edit</span>
        <h1 id="hero-title">Find your<br/><em>everyday products.</em></h1>
        <p>Discover fashion, tech and home essentials from independent stores across Nigeria.</p>
        <Link className="ek-action" href="/categories/shop">Shop the marketplace</Link>
      </div>
      <div className="ek-hero-media">
        <Image src="/images/collections/lagos.webp" alt="A woman in a patterned terracotta jacket wearing ivory headphones and carrying a woven bag" fill priority sizes="(max-width:767px) 100vw, (max-width:1360px) 82vw, 1063px"/>
      </div>
    </section>
  </HeroRotation>
  <TopDepartments />
  <HomeProducts />
  <section className="ek-pocket" aria-labelledby="app-title">
    <div className="ek-pocket-copy">{!festiveSeason && <span className="ek-kicker">The EkivaMart app</span>}
      <h2 id="app-title">{festiveSeason ? 'The EkivaMart app' : <>Shop<br/>EkivaMart<br/>on mobile.</>}</h2>
      <p>{festiveSeason ? 'Shop your favourite stores and track your orders on the go.' : 'Shop fashion, electronics and home essentials from independent stores. Save your favourites and track orders in the app.'}</p>
      <div className="ek-availability">
        <span>Coming soon<span className="sr-only"> on iOS and Android</span></span>
        <span className="ek-availability-icons" aria-hidden="true">
          <FaApple />
          <DiAndroid />
        </span>
      </div>
    </div>
    <AppScreenPreview />
  </section>
  <Newsletter />
</div>}
