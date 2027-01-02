import { trackGA } from '@/lib/analytics/ga';
import {
  trackWaxGroupCreate,
  trackWaxGroupShare,
  trackWaxJoin,
  trackWaxRankingView,
  trackWaxWeethClick,
} from '@/lib/analytics/waxEvents';

jest.mock('@/lib/analytics/ga', () => ({ trackGA: jest.fn() }));

const mockTrackGA = jest.mocked(trackGA);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('wax events', () => {
  it.each([
    ['public', 'link'],
    ['public', 'none'],
    ['club', 'saved'],
  ] as const)('입장 경로(%s)와 그룹 경로(%s)만 담는다', (entry, group) => {
    trackWaxJoin({ entry, group });

    expect(mockTrackGA).toHaveBeenCalledWith('wax_join', { wax_entry: entry, wax_group: group });
  });

  it('그룹 생성은 입장 경로만, 공유는 공유 방법만 담는다', () => {
    trackWaxGroupCreate({ entry: 'public' });
    trackWaxGroupShare({ method: 'copy' });

    expect(mockTrackGA).toHaveBeenNthCalledWith(1, 'wax_group_create', { wax_entry: 'public' });
    expect(mockTrackGA).toHaveBeenNthCalledWith(2, 'wax_group_share', { wax_share_method: 'copy' });
  });

  it('랭킹 조회는 본 랭킹과 보게 된 방법만 담는다', () => {
    trackWaxRankingView({ view: 'members', trigger: 'tab' });

    expect(mockTrackGA).toHaveBeenCalledWith('wax_ranking_view', {
      wax_ranking_tab: 'members',
      wax_ranking_trigger: 'tab',
    });
  });

  it.each(['badge', 'help', 'exit', 'group'] as const)(
    'Weeth 링크 위치(%s)를 담는다',
    (placement) => {
      trackWaxWeethClick({ placement });

      expect(mockTrackGA).toHaveBeenCalledWith('wax_weeth_click', { wax_placement: placement });
    },
  );
});
