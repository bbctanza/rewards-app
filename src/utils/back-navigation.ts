import type { Href, useRouter } from 'expo-router';

type Router = ReturnType<typeof useRouter>;

export function backOrReplace(router: Router, fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
