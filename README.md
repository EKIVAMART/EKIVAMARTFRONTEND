This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.



### Component credits

The support orb, notification bell, verification-code input, policy navigation rail, and password eye use [Rare UI](https://rareui.com) by Swami Malode, adapted for EkivaMart. Password feedback and toast styling also draw on its patterns. Source notices and [license terms](THIRD_PARTY_NOTICES/rare-ui-LICENSE.txt) are included in this project.

## Ambassador signup links

The storefront handles `/signup?referralCode=…` for shoppers opening an ambassador link in a browser. To enable the same link in the signed mobile apps, set `EKIVAMART_APPLE_APP_ID_PREFIX` to the release app’s Apple application identifier prefix and `EKIVAMART_ANDROID_SHA256_FINGERPRINTS` to the comma-separated SHA-256 fingerprints of the distributed Android signing certificates. The domain serves both association documents under `/.well-known/` once their respective values are configured. Serve them directly over HTTPS on each referral hostname.
