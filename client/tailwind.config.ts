import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        cream: '#FBF6EC',
        ink: '#1A1A17',
        'taxi-yellow': '#F5B50A',
        'deep-green': '#1F5D3A',
        'emergency-red': '#B3261E',
        divider: '#E3DACA',
      },
      fontFamily: {
        serif: [
          'var(--font-noto-serif)',
          'var(--font-noto-bengali)',
          'var(--font-noto-devanagari)',
          'Georgia',
          'serif',
        ],
        sans: [
          'var(--font-noto-sans)',
          'var(--font-noto-bengali)',
          'var(--font-noto-devanagari)',
          'system-ui',
          'sans-serif',
        ],
      },
      screens: {
        xs: '390px',
      },
    },
  },
  plugins: [],
};

export default config;
