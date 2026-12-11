import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';

interface ReleaseNotePaginationProps {
  className?: string;
  /** 0부터 시작 */
  page: number;
  hasNext: boolean;
  keyword?: string;
}

function buildHref(page: number, keyword?: string) {
  const params = new URLSearchParams();
  if (keyword) params.set('q', keyword);
  if (page > 0) params.set('page', String(page + 1));
  const query = params.toString();
  return query ? `/release-notes?${query}` : '/release-notes';
}

/** SliceResponse 는 전체 개수를 주지 않으므로 이전/현재/다음만 보여준다 */
function ReleaseNotePagination({ className, page, hasNext, keyword }: ReleaseNotePaginationProps) {
  if (page === 0 && !hasNext) return null;

  return (
    <Pagination className={className}>
      <PaginationContent>
        {page > 0 && (
          <PaginationItem>
            <PaginationPrevious href={buildHref(page - 1, keyword)} />
          </PaginationItem>
        )}
        <PaginationItem>
          <PaginationLink isActive href={buildHref(page, keyword)}>
            {page + 1}
          </PaginationLink>
        </PaginationItem>
        {hasNext && (
          <PaginationItem>
            <PaginationNext href={buildHref(page + 1, keyword)} />
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
  );
}

export { ReleaseNotePagination, type ReleaseNotePaginationProps };
