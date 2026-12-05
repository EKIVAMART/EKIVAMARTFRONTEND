import { festiveSeason } from '@/lib/seasonal-theme';
import Image from 'next/image';

export default function AppScreenPreview() {
  if (festiveSeason) {
    return (
      <div className="season-app-art" aria-hidden="true">
        <div className="season-phones">
          <Image
            className="season-home-screen"
            src="/seasonal/app-home.webp"
            width={440}
            height={918}
            sizes="(max-width: 600px) 100px, 120px"
            alt=""
          />
          <Image
            className="season-shop-screen"
            src="/seasonal/app-categories.webp"
            width={440}
            height={918}
            sizes="(max-width: 600px) 100px, 120px"
            alt=""
          />
        </div>
      </div>
    );
  }
  return (
    <div className="ek-pocket-art">
      <Image
        src="/images/collections/app-showcase.webp"
        width={1000}
        height={854}
        sizes="(max-width:700px) 100vw, (max-width:1360px) 55vw, 713px"
        alt="EkivaMart shopping app showing categories and flash sales beneath a green and lime shop awning"
      />
    </div>
  );
}
