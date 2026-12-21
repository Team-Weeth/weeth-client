import { NextRequest, NextResponse } from 'next/server';
import { FILE_URL_HOSTS } from '@/constants/board/fileHosts';
import { buildAttachmentDisposition } from '@/lib/contentDisposition';

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get('url');
  const fileName = request.nextUrl.searchParams.get('fileName');

  if (!url) {
    return NextResponse.json({ error: 'url is required' }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return NextResponse.json({ error: 'invalid url' }, { status: 400 });
  }

  if (parsed.protocol !== 'https:') {
    return NextResponse.json({ error: 'https required' }, { status: 400 });
  }

  if (!(FILE_URL_HOSTS as readonly string[]).includes(parsed.hostname)) {
    return NextResponse.json({ error: 'forbidden host' }, { status: 403 });
  }

  const upstream = await fetch(url);
  if (!upstream.ok) {
    return NextResponse.json({ error: 'upstream error' }, { status: upstream.status });
  }

  const headers = new Headers();
  const contentType = upstream.headers.get('content-type');
  if (contentType) headers.set('Content-Type', contentType);
  // 진행률 표시용. 압축 응답은 fetch가 풀어서 길이가 달라지므로 그대로 전달하지 않는다
  const contentLength = upstream.headers.get('content-length');
  if (contentLength && !upstream.headers.get('content-encoding')) {
    headers.set('Content-Length', contentLength);
  }

  headers.set('Content-Disposition', buildAttachmentDisposition(fileName));

  return new NextResponse(upstream.body, { status: 200, headers });
}
