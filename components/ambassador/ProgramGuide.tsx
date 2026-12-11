import Image from 'next/image';
import {
  IdentificationCardIcon,
  ShareNetworkIcon,
  ShoppingCartSimpleIcon,
  WalletIcon,
} from '@phosphor-icons/react';
import { DiscountRates } from './Program';

const steps = [
  {
    Icon: IdentificationCardIcon,
    title: 'Send your application',
    description:
      'Sign in to EkivaMart, fill in your contact and location details, and submit your application for review.',
  },
  {
    Icon: ShareNetworkIcon,
    title: 'Share your referral link',
    description:
      'Once approved, copy your personal link or code from your dashboard. Share it with people in your campus or community who are new to EkivaMart.',
  },
  {
    Icon: ShoppingCartSimpleIcon,
    title: 'Your referral shops',
    description:
      'The shopper signs up by email with your code. Their cart shows how close they are to unlocking their one-time discount.',
  },
  {
    Icon: WalletIcon,
    title: 'Earn and track rewards',
    description:
      'Earn on eligible items in each order up to and including the order that uses the discount. All rewards for an order arrive together after its full return window closes.',
  },
];

const questions = [
  {
    question: 'How will I know if I’m approved?',
    answer:
      'Sign in and return to this page to check your application status. EkivaMart also sends an email and an in-app notification when your application is approved.',
  },
  {
    question: 'Can I apply if my institution isn’t listed?',
    answer:
      'Yes. Select your state and city, then leave the optional institution field blank if you can’t find your school.',
  },
  {
    question: 'When should a shopper use my referral code?',
    answer:
      'Ask them to use the code when they create a new account by email. Your dashboard records the referral after they sign up.',
  },
  {
    question: 'How do I withdraw my earnings?',
    answer:
      'Open Withdrawals in your dashboard, set up your payout account, and request a withdrawal once your available balance meets the minimum shown there.',
  },
];

export function ProgramGuide() {
  return (
    <div className="am-public-guide">
      <section
        id="how-it-works"
        className="am-guide-section"
        aria-labelledby="am-steps-title"
      >
        <h2 id="am-steps-title">How referrals work</h2>
        <ol className="am-steps">
          {steps.map(({ Icon, title, description }, index) => (
            <li className="am-step" key={title}>
              <Icon
                className="am-step-mark"
                size={42}
                weight="duotone"
                aria-hidden="true"
              />
              <p className="am-step-number">Step {index + 1}</p>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="am-prepare" aria-labelledby="am-prepare-title">
        <div className="am-prepare-copy">
          <h2 id="am-prepare-title">Before you apply</h2>
          <p>
            Use your EkivaMart account to start the application. Have these
            details ready.
          </p>
          <ul>
            <li>
              <strong>A valid phone number.</strong> Add one if it’s missing
              from your account.
            </li>
            <li>
              <strong>Your state and city.</strong> Choose both from the
              application form.
            </li>
            <li>
              <strong>Your institution and WhatsApp number.</strong> Add either
              if you’d like. Both fields are optional.
            </li>
          </ul>
        </div>
        <Image
          src="/images/collections/ambassador-campus-guide.webp"
          width={760}
          height={569}
          sizes="(max-width: 640px) 75vw, 350px"
          alt=""
        />
      </section>

      <section className="am-questions" aria-labelledby="am-questions-title">
        <h2 id="am-questions-title">Common questions</h2>
        <div className="am-question-list">
          {questions.map(({ question, answer }) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
          <DiscountRates />
        </div>
      </section>
    </div>
  );
}
