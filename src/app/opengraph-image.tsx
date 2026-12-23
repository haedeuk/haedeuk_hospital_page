import { OG_SIZE } from '@/lib/seo/metadata';
import { OG_CONTENT_TYPE, renderOgImage } from '@/lib/seo/ogImage';

// 하위 페이지는 파일을 따로 두지 않고 이 이미지를 함께 쓴다
export const alt = '해득금천한의원';
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgImage();
}
