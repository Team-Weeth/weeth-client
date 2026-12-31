import { trackGA } from '@/lib/analytics/ga';
import { trackWaxJoin, trackWaxWeethClick } from '@/lib/analytics/waxEvents';

jest.mock('@/lib/analytics/ga', () => ({ trackGA: jest.fn() }));

const mockTrackGA = jest.mocked(trackGA);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('wax events', () => {
  it.each(['public', 'club'] as const)('입장 경로(%s)만 담는다', (entry) => {
    trackWaxJoin({ entry });

    expect(mockTrackGA).toHaveBeenCalledWith('wax_join', { wax_entry: entry });
  });

  it.each(['badge', 'help', 'exit'] as const)('Weeth 링크 위치(%s)를 담는다', (placement) => {
    trackWaxWeethClick({ placement });

    expect(mockTrackGA).toHaveBeenCalledWith('wax_weeth_click', { wax_placement: placement });
  });
});
