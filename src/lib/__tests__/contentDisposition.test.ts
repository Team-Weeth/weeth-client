import { buildAttachmentDisposition } from '@/lib/contentDisposition';

function decodedFileNameStar(header: string): string {
  const encoded = header.split("filename*=UTF-8''")[1];
  return decodeURIComponent(encoded);
}

describe('buildAttachmentDisposition', () => {
  it.each([
    'Sample(1)A_2주차.pdf',
    '회의록 최종본.hwp',
    "[공지] 1차 발표 #2 & Q&A (수정)'s.pptx",
    '100% 완료!.zip',
  ])('한글·공백·특수문자 파일명을 그대로 보존한다: %s', (fileName) => {
    const header = buildAttachmentDisposition(fileName);
    expect(header.startsWith('attachment;')).toBe(true);
    expect(decodedFileNameStar(header)).toBe(fileName);
  });

  it('filename* 값에는 RFC 5987에서 허용되지 않는 문자가 남지 않는다', () => {
    const header = buildAttachmentDisposition("a'b(c)*.pdf");
    expect(header.split("filename*=UTF-8''")[1]).toMatch(/^[A-Za-z0-9%!._~-]+$/);
  });

  it('ASCII 폴백 filename에는 비ASCII 문자를 치환한다', () => {
    expect(buildAttachmentDisposition('2주차.pdf')).toContain('filename="2__.pdf"');
  });

  it.each([
    ['../etc/passwd', '.._etc_passwd'],
    ['a"b\r\nc.txt', 'a_b__c.txt'],
  ])('경로 구분자·따옴표·제어 문자를 치환한다: %s', (input, expected) => {
    expect(decodedFileNameStar(buildAttachmentDisposition(input))).toBe(expected);
  });

  it.each([null, '', '   '])('파일명이 비어 있으면 download로 대체한다: %p', (input) => {
    expect(decodedFileNameStar(buildAttachmentDisposition(input))).toBe('download');
  });
});
