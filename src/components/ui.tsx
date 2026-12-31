import type { ButtonHTMLAttributes } from 'react';

const tones = {
  plain: 'bg-raised text-ink',
  primary: 'bg-clay text-bg',
  accent: 'bg-saffron text-bg',
  good: 'bg-good text-bg',
};

export function Button({ tone = 'plain', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof tones }) {
  return <button type="button" className={`rounded-card px-4 font-semibold ${tones[tone]} ${className}`} {...props} />;
}
