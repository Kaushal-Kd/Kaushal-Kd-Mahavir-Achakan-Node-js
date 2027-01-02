import { useMediaQuery } from './useBreakpoint.js';

/**
 * A phone held upright, or on its side (wide but very short). Tablets and desktops never match.
 * Keep in step with the `phone:` variant in tailwind.config.js and the phone rules in index.css.
 */
export const PHONE_MEDIA_QUERY =
  '(max-width: 639px), (max-width: 1023px) and (max-height: 500px)';

export function useIsPhone() {
  return useMediaQuery(PHONE_MEDIA_QUERY);
}
