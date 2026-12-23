import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { OG_SIZE } from './metadata';

export const OG_CONTENT_TYPE = 'image/png';

// OG 이미지(카카오톡·검색 결과 미리보기)는 테마와 상관없이 하나다. 딥그린 바탕 가운데에 어두운 배경용 로고.
const BACKGROUND = '#24382D';

// 원본 684×98 비율을 유지한다
const LOGO_SIZE = { width: 616, height: 88 };

async function loadLogo(): Promise<string> {
  const file = await readFile(join(process.cwd(), 'src/assets/images/logo/logo-white.png'));
  return `data:image/png;base64,${file.toString('base64')}`;
}

export async function renderOgImage() {
  const logo = await loadLogo();

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: BACKGROUND,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logo} width={LOGO_SIZE.width} height={LOGO_SIZE.height} />
      </div>
    ),
    OG_SIZE,
  );
}
