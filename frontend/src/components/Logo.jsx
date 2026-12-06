import { cx } from './ui';

const SIZE = {
  sm: ['text-2xl', 'mt-1.5 text-xs tracking-[0.3em]'],
  md: ['text-4xl', 'mt-2 text-xs tracking-[0.38em]'],
  xl: ['text-[5.5rem] sm:text-[8rem]', 'mt-4 text-sm tracking-[0.45em] sm:text-base'],
};

/** Wordmark KHP (mengikuti logo resmi: huruf geometris tipis, jarak lebar) dengan keterangan tahun berdiri. */
export default function Logo({ light = false, size = 'md', tagline = true, className }) {
  const [big, small] = SIZE[size];
  return (
    <div
      role="img"
      aria-label="Kedai Hitam Putih, sejak 2015"
      className={cx(
        'inline-flex flex-col items-center leading-none',
        light ? 'text-white' : 'text-ink',
        className,
      )}
    >
      <span aria-hidden className={cx('font-display font-light tracking-[0.06em]', big)}>
        KHP
      </span>
      {tagline && (
        <span aria-hidden className={cx('font-medium uppercase', small)}>
          Since 2015
        </span>
      )}
    </div>
  );
}
