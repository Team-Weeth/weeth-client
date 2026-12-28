import fs from 'node:fs';
import path from 'node:path';

const SRC_DIR = path.join(process.cwd(), 'src');
const ALLOWED_FILE = path.join('constants', 'board', 'fileHosts.ts');
const HOST_PATTERN = /amazonaws\.com|cdn\.weeth\.kr/;

function listSourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === '__tests__' || entry.name === 'mocks' ? [] : listSourceFiles(fullPath);
    }
    return /\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.d.ts') ? [fullPath] : [];
  });
}

describe('파일 호스트 관리', () => {
  it('업로드 파일 호스트는 constants/board/fileHosts.ts에서만 선언한다', () => {
    const offenders = listSourceFiles(SRC_DIR)
      .filter((file) => !file.endsWith(ALLOWED_FILE))
      .filter((file) => !file.includes(`${path.sep}test-utils${path.sep}`))
      .filter((file) => HOST_PATTERN.test(fs.readFileSync(file, 'utf-8')))
      .map((file) => path.relative(SRC_DIR, file));

    expect(offenders).toEqual([]);
  });
});
