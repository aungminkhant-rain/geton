import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}', './messages/**/*.{json,md}'],
  theme: {
    extend: {
      colors: {
        primary: 'var(--primary)',
        'primary-hover': 'var(--primary-hover)',
        accent: 'var(--accent)',
        canvas: 'var(--canvas)',
        surface: 'var(--surface)',
        'surface-soft': 'var(--surface-soft)',
        'surface-hover': 'var(--surface-hover)',
        hairline: 'var(--hairline)',
        'hairline-soft': 'var(--hairline-soft)',
        'hairline-strong': 'var(--hairline-strong)',
        ink: 'var(--ink)',
        charcoal: 'var(--charcoal)',
        slate: 'var(--slate)',
        steel: 'var(--steel)',
        muted: 'var(--muted)',
        success: 'var(--semantic-success)',
        warning: 'var(--semantic-warning)',
        error: 'var(--semantic-error)',
        info: 'var(--semantic-info)',
        'link-blue': 'var(--semantic-info)',
        'tint-mint': 'var(--tint-mint)',
        'tint-peach': 'var(--tint-peach)',
        'tint-rose': 'var(--tint-rose)',
        'tint-sky': 'var(--tint-sky)',
        'tint-lavender': 'var(--tint-lavender)',
        'tint-cream': 'var(--tint-cream)',
        'tint-gray': 'var(--tint-gray)',
      },
      borderRadius: { md: '8px', lg: '12px', xl: '16px' },
      fontFamily: { sans: ['var(--font-sans)'], mono: ['var(--font-mono)'] },
      boxShadow: { card: 'none', popover: '0 8px 24px rgba(15,15,15,.10)' },
      spacing: { sidebar: '240px', topbar: '56px', bottomnav: '64px' },
    },
  },
  plugins: [],
};

export default config;
