import { Onest, Unbounded } from 'next/font/google';

/**
 * Shriftlar build vaqtida yuklab olinadi va saytning o'zidan beriladi:
 * Google Fonts'ga bloklovchi so'rov yo'q (PageSpeed: "render-blocking requests").
 */
const onest = Onest({ subsets: ['latin', 'cyrillic'], weight: ['400', '500', '600', '700'], display: 'swap', variable: '--f-onest' });
const unbounded = Unbounded({ subsets: ['latin', 'cyrillic'], weight: ['600', '700'], display: 'swap', variable: '--f-unbounded' });

/** <html> elementiga qo'yiladigan klasslar. */
export const fontClass = `${onest.variable} ${unbounded.variable}`;
