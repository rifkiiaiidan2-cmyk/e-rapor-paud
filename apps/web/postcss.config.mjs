/**
 * PostCSS untuk Tailwind CSS v4 (sesuai docs/desain/DESIGN.md bagian 1).
 * Token desain ada di app/tokens.css, diimpor sekali oleh app/globals.css.
 * @type {import('postcss-load-config').Config}
 */
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
