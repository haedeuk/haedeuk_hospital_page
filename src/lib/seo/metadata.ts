import { SITE_KEYWORDS, SITE_NAME } from '@/constants/site';
import type { Metadata } from 'next';

interface PageMetadataInput {
  title: string;
  description: string;
  path: string;
  keywords?: readonly string[];
}

export const OG_SIZE = { width: 1200, height: 630 };

// 모든 페이지가 OG 이미지 하나(src/app/opengraph-image.tsx)를 함께 쓴다.
// 페이지가 openGraph 를 지정하면 루트 이미지를 물려받지 못하므로 주소를 직접 넣는다.
const OG_IMAGE = { url: '/opengraph-image', ...OG_SIZE, alt: SITE_NAME };

// 페이지 메타데이터 한 벌: canonical · Open Graph · Twitter 를 같은 값으로 맞춘다.
export function createPageMetadata({ title, description, path, keywords = [] }: PageMetadataInput): Metadata {
  return {
    title,
    description,
    keywords: [...keywords, ...SITE_KEYWORDS],
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      locale: 'ko_KR',
      siteName: SITE_NAME,
      url: path,
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [OG_IMAGE],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [OG_IMAGE.url],
    },
  };
}
