import type { PostState, UploadFileItem } from '@/stores/usePostStore';

interface PostDraft {
  board: number | null;
  title: string;
  content: string;
  files: UploadFileItem[];
}

/** 저장되지 않은 변경 여부. 수정 화면은 원본(`_snapshot`) 대비, 작성 화면은 입력 유무로 판정 */
function hasPostChanges({
  board,
  title,
  content,
  files,
  _snapshot: snapshot,
}: Pick<PostState, 'board' | 'title' | 'content' | 'files' | '_snapshot'>): boolean {
  if (snapshot) {
    return (
      board !== snapshot.board ||
      title !== snapshot.title ||
      content !== snapshot.content ||
      files.map((f) => f.id).join(',') !== snapshot.fileIds.join(',')
    );
  }

  // Tiptap은 빈 에디터에서도 '<p></p>' 등의 HTML을 반환하므로 태그를 제거하되, 글자 없이도 내용인 구분선·표는 인정
  const hasContent = /<(hr|table)\b/i.test(content) || !!content.replace(/<[^>]*>/g, '').trim();
  return title.length > 0 || hasContent || files.length > 0;
}

/** 업로드 전 파일의 `blob:` 주소는 페이지를 벗어나면 무효이므로 해당 노드 제거 */
function removeLocalFileNodes(html: string): string {
  if (!html.includes('blob:')) return html;

  const { body } = new DOMParser().parseFromString(html, 'text/html');
  body.querySelectorAll('[data-src^="blob:"]').forEach((node) => node.remove());
  body.querySelectorAll('img[src^="blob:"]').forEach((img) => {
    (img.closest('figure') ?? img).remove();
  });
  body.querySelectorAll('[data-image-group]').forEach((group) => {
    const figures = group.querySelectorAll('figure');
    // 묶음은 2장 이상이 전제이므로 1장만 남으면 단일 이미지로 전환
    if (figures.length <= 1) group.replaceWith(...figures);
  });
  return body.innerHTML;
}

function toPostDraft({ board, title, content, files }: PostState): PostDraft {
  return {
    board,
    title,
    content,
    files: files.filter((f) => f.uploaded).map((f) => ({ ...f, file: undefined })),
  };
}

export { hasPostChanges, removeLocalFileNodes, toPostDraft, type PostDraft };
