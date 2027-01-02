'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { preloadWaxCharacters } from '@/components/minigame/wax/WaxCharacter';
import { WaxEntryScreen } from '@/components/minigame/wax/WaxEntryScreen';
import { WaxExitDialog } from '@/components/minigame/wax/WaxExitDialog';
import { WaxGroupCreatedNotice } from '@/components/minigame/wax/WaxGroupCreatedNotice';
import { WaxGroupSwitchDialog } from '@/components/minigame/wax/WaxGroupSwitchDialog';
import { WaxHelpDialog } from '@/components/minigame/wax/WaxHelpDialog';
import { WaxNicknameDialog } from '@/components/minigame/wax/WaxNicknameDialog';
import { WaxRankingDialog } from '@/components/minigame/wax/WaxRankingDialog';
import { WaxRankingHud } from '@/components/minigame/wax/WaxRankingHud';
import {
  ClassroomBadge,
  DepthButton,
  HelpButton,
  NoiseIndicator,
  NoticeBadge,
  ProfessorAlert,
  ReactionPanel,
  RoomControls,
} from '@/components/minigame/wax/WaxHud';
import { useWaxConnection } from '@/hooks/useWaxConnection';
import { useWaxGroup } from '@/hooks/useWaxGroup';
import { toastWarning } from '@/stores/useToastStore';
import {
  trackWaxGroupCreate,
  trackWaxJoin,
  trackWaxRankingView,
  trackWaxWeethClick,
} from '@/lib/analytics/waxEvents';
import { createWaxGroup } from '@/lib/apis/waxGroup';
import { lockPointer } from '@/lib/minigame/pointerLock';
import { WaxAudio } from '@/lib/minigame/waxAudio';
import { WAX_EMOTES } from '@/constants/wax';
import { cn } from '@/lib/cn';
import type { WaxWeethPlacement } from '@/lib/analytics/waxEvents';
import type { CSSProperties, PointerEvent, RefObject } from 'react';
import type { WaxControls, WaxNearSeat, WaxView } from '@/components/minigame/wax/WaxScene';
import type { WaxRankingTab } from '@/components/minigame/wax/WaxRankingDialog';
import type { WaxHeldBallInput } from '@/components/minigame/wax/WaxHeldBall';
import type { WaxRankingView } from '@/lib/analytics/waxEvents';
import type { WaxGroup, WaxState } from '@/types/wax';

const Scene = dynamic(() => import('@/components/minigame/wax/WaxScene').then((m) => m.WaxScene), {
  ssr: false,
  loading: () => (
    <div className="text-text-alternative typo-body2 grid h-full place-items-center">
      학교 문을 여는 중…
    </div>
  ),
});

const WEETH_URL =
  'https://www.weeth.kr/landing?utm_source=wax&utm_medium=minigame&utm_campaign=professor';
/** 어느 링크에서 들어온 방문인지 따로 셀 수 있게 utm_content를 붙인다. */
const weethUrl = (placement: WaxWeethPlacement) => `${WEETH_URL}&utm_content=${placement}`;
/** 이전 페이지 없이 바로 들어온 경우(새 탭·공유 링크) 나가기를 누르면 이동할 곳 */
const EXIT_FALLBACK = '/';

const RANKING_VIEW: Record<WaxRankingTab, WaxRankingView> = {
  DAILY: 'daily',
  WEEKLY: 'weekly',
  GROUP: 'group',
};

const glass = 'rounded-lg border border-line bg-container-neutral/85 shadow-lg backdrop-blur-md';

function roster(state: WaxState | null) {
  if (!state) return '';
  return state.players
    .map((player) =>
      player.seat === null ? player.id : `${player.id}@${player.room}:${player.seat}`,
    )
    .sort()
    .join('|');
}

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

/** 화면 왼쪽 아래 가상 조이스틱. 터치 기기에서 걷기에 쓴다. 손잡이는 바깥 원 안에서만 움직인다. */
const JOYSTICK_TRAVEL = 28;

function Joystick({ controlsRef }: { controlsRef: RefObject<WaxControls> }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const origin = useRef<{ x: number; y: number; id: number } | null>(null);
  function update(event: PointerEvent<HTMLDivElement>) {
    if (!origin.current || origin.current.id !== event.pointerId) return;
    const dx = event.clientX - origin.current.x;
    const dy = event.clientY - origin.current.y;
    const length = Math.min(JOYSTICK_TRAVEL, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);
    const next = { x: Math.cos(angle) * length, y: Math.sin(angle) * length };
    setKnob(next);
    controlsRef.current.joystick = { x: next.x / JOYSTICK_TRAVEL, y: next.y / JOYSTICK_TRAVEL };
  }
  function end() {
    origin.current = null;
    setKnob({ x: 0, y: 0 });
    controlsRef.current.joystick = { x: 0, y: 0 };
  }
  return (
    <div
      aria-label="이동 조이스틱"
      className="bg-neutral-0/70 relative size-[105px] touch-none rounded-full border-2 border-neutral-900/12 backdrop-blur-[6px]"
      onPointerDown={(event) => {
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          /* 이미 끝난 포인터는 캡처할 수 없다. 이동은 계속 받는다. */
        }
        const rect = event.currentTarget.getBoundingClientRect();
        origin.current = {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          id: event.pointerId,
        };
        update(event);
      }}
      onPointerMove={update}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div
        className="bg-brand-primary absolute top-1/2 left-1/2 size-[49px] rounded-full"
        style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
      />
    </div>
  );
}

/**
 * 1인칭으로 바꾸는 키·버튼 입력 안에서 포인터 락을 건다(브라우저는 사용자 입력 중에만 허용한다).
 * setState 갱신 함수 안에서 부르면 개발 모드에서 두 번 실행돼 락 요청이 겹쳐 실패하므로 핸들러에서 직접 부른다.
 */
function toggleView(current: WaxView, touch: boolean): WaxView {
  const next = current === 'third' ? 'first' : 'third';
  const canvas = document.querySelector<HTMLCanvasElement>('[data-testid=wax-game] canvas');
  if (next === 'first' && !touch) lockPointer(canvas);
  if (next === 'third' && document.pointerLockElement) document.exitPointerLock();
  return next;
}

interface WaxGameProps {
  /** 서비스 화면 안에 넣을 때. 입장 전에는 부모 영역(GNB 아래)을 채우고, 입장하면 화면 전체를 덮는다. */
  embedded?: boolean;
  /** 나가기를 눌렀을 때 할 일. 없으면 이전 페이지로 돌아간다. */
  onLeave?: () => void;
}

/** PC 소리 게이지: 왁뿌볼 오른쪽 40px, 아래끝을 공 아래끝에 맞춘다. 변수는 WaxHeldBall이 매 프레임 갱신한다. */
const NOISE_BESIDE_BALL: CSSProperties = {
  left: 'calc(var(--wax-ball-right, 60%) + 40px)',
  bottom: 'calc(100% - var(--wax-ball-bottom, 85%))',
};

/** PC 소리 게이지 높이 = 공 높이. 변수가 아직 없으면 0px이라 최소 높이(120px)가 쓰인다. */
const NOISE_BAR_BALL_HEIGHT: CSSProperties = {
  height: 'max(120px, calc(var(--wax-ball-bottom, 0px) - var(--wax-ball-top, 0px)))',
};

export function WaxGame({ embedded = false, onLeave }: WaxGameProps = {}) {
  const [notice, setNotice] = useState('');
  const { group, invite, answerInvite, startCreation, selectCreated } = useWaxGroup();
  const game = useWaxConnection(group?.id ?? null);
  const { state, layout, myId, status, pressing } = game;
  const [started, setStarted] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [starting, setStarting] = useState(false);
  const [muted, setMuted] = useState(false);
  const [view, setView] = useState<WaxView>('third');
  const [near, setNear] = useState<WaxNearSeat | null>(null);
  const [touch, setTouch] = useState(false);
  const [caught, setCaught] = useState(false);
  const [pop, setPop] = useState<{ text: string; key: number; big: boolean } | null>(null);
  /** 서버가 입력 없음으로 내보내기까지 남은 초. 20초 이하일 때만 값이 있다. */
  const [idleLeft, setIdleLeft] = useState<number | null>(null);
  const [exitOpen, setExitOpen] = useState(false);
  /** 닉네임 결정 모달. 입장 버튼을 누르면 열리고, 이름을 고르거나 닫으면 닫힌다. 서버가 이름을 거절하면 다시 연다. */
  const [choosing, setChoosing] = useState(false);
  const [rankingOpen, setRankingOpen] = useState(false);
  /** 한 판은 처음 정한 그룹에만 기록되므로 입장하기 전에만 팀 변경 가능 */
  const canSwitch = !started || choosing;
  /**
   * 팀을 바꿀지 묻는 중. 겹쳐 띄우면 터치에서 뒤의 창까지 닫히므로 닉네임 창은 그동안 숨기고,
   * 새 팀 이름을 적고 있을 수 있는 랭킹 창은 닫힌 뒤에 물음
   */
  const askingSwitch = invite !== null && canSwitch && !rankingOpen;
  const missedInvite = invite !== null && !canSwitch;
  /** 닉네임 모달에서 방금 만든 그룹. 게임 화면에 공유 안내를 한 번 띄우는 데 사용 */
  const [justCreated, setJustCreated] = useState<WaxGroup | null>(null);
  /** 랭킹 창을 닫으면 포커스를 돌려보낼 버튼 */
  const rankingTrigger = useRef<HTMLElement | null>(null);
  const [rankingTab, setRankingTab] = useState<WaxRankingTab>('DAILY');
  const leaving = useRef(false);
  const joinTracked = useRef(false);
  /** 닉네임 모달을 닫은 뒤 늦게 끝난 그룹 생성이 게임에 입장시키지 않게 구분하는 번호 */
  const namingAttempt = useRef(0);
  const sound = useRef<WaxAudio | null>(null);
  const controls = useRef<WaxControls>({
    joystick: { x: 0, y: 0 },
    sprint: false,
    sitRequest: false,
  });
  const heldInput = useRef<WaxHeldBallInput>({
    crack: 0,
    layer: 0,
    smallCracks: 0,
    bigCracks: 0,
    pressing: false,
    lowered: false,
  });
  const heard = useRef({ small: -1, big: -1, caughts: -1, whack: '' });
  const help = useRef<HTMLDialogElement>(null);

  const you = state?.you;
  const room = layout?.rooms.find((candidate) => candidate.id === you?.room);
  const seat = room && you?.seat != null ? room.seats[you.seat] : null;
  const professor = state?.professors.find((candidate) => candidate.room === you?.room);
  const seatedVariant =
    seat && (you?.status === 'seated' || you?.status === 'spotted' || you?.status === 'whacked')
      ? seat.variant
      : null;

  useEffect(() => {
    setTouch(window.matchMedia('(pointer: coarse)').matches);
    void preloadWaxCharacters()
      .then(() => setAssetsReady(true))
      .catch(() => setNotice('캐릭터를 불러오지 못했어요. 새로고침해주세요.'));
  }, []);

  useEffect(() => () => sound.current?.close(), []);

  // myId는 재접속해도 다시 생기므로 화면을 연 뒤 첫 입장만 센다.
  useEffect(() => {
    if (!myId || joinTracked.current) return;
    joinTracked.current = true;
    trackWaxJoin({ entry: embedded ? 'club' : 'public', group: group?.source ?? 'none' });
  }, [myId, embedded, group]);

  // 서버 스냅샷 변화를 소리·연출로 바꾼다. 소리는 본인에게만 들린다.
  useEffect(() => {
    if (!state || !layout) return;
    const audio = sound.current;
    const me = state.you;
    const memory = heard.current;
    heldInput.current = {
      crack: me.crack,
      layer: me.layer,
      smallCracks: me.smallCracks,
      bigCracks: me.bigCracks,
      pressing: pressing && me.status === 'seated',
      lowered: me.status === 'spotted' || me.status === 'whacked',
    };
    if (seat) {
      if (memory.small >= 0 && me.smallCracks > memory.small) {
        audio?.smallCrack(seat.variant);
        setPop({ text: '빠직!', key: me.smallCracks * 2, big: false });
      }
      if (memory.big >= 0 && me.bigCracks > memory.big) {
        audio?.bigCrack(seat.variant);
        setPop({ text: '빠자작!', key: me.bigCracks * 2 + 1, big: true });
      }
    }
    memory.small = me.smallCracks;
    memory.big = me.bigCracks;
    if (memory.caughts >= 0 && me.caughts > memory.caughts) setCaught(true);
    memory.caughts = me.caughts;
    // 같은 공간에서 교수님이 때리는 순간 '딱'
    const myRoom =
      me.room === 0 ? null : state.professors.find((candidate) => candidate.room === me.room);
    const whackKey = myRoom?.mode === 'whacking' ? `${myRoom.room}:${myRoom.targetId}` : '';
    if (whackKey && whackKey !== memory.whack && audio) {
      const target = state.players.find((player) => player.id === myRoom?.targetId);
      audio.whack(target ? Math.hypot(target.x - me.x, target.z - me.z) : 4);
    }
    memory.whack = whackKey;
    audio?.setScene(
      me.room === 0 ? 'hallway' : 'classroom',
      Boolean(myRoom && myRoom.mode === 'writing'),
    );
  }, [state, layout, seat, pressing]);

  // 누르는 동안 주무르는 녹음을 0.7초마다 이어 재생하고, 손을 떼면 끊는다.
  const kneadVariant = pressing && seat ? seat.variant : null;
  useEffect(() => {
    const audio = sound.current;
    if (kneadVariant === null || !audio) return;
    audio.knead(kneadVariant);
    const timer = setInterval(() => audio.knead(kneadVariant), 700);
    return () => {
      clearInterval(timer);
      audio.stopKnead();
    };
  }, [kneadVariant]);

  useEffect(() => {
    if (!started) return;
    function down(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey) return;
      // 단축키는 물리 키(event.code)로 본다. 한글 입력 중 ㅂ·ㄷ도 Q·E라서, 입력칸이나 모달(닉네임 등)에서는 무시한다.
      if (isTyping(event.target)) return;
      if (document.querySelector('dialog[open], [role=alertdialog], [role=dialog]')) return;
      // 꾹 누르는 동안 오는 반복 keydown도 막아야 한다. 막지 않으면 포커스가 남은 HUD 버튼(시점 전환 등)이
      // Space를 뗄 때 클릭돼 앉아 있는 사이 몰래 1인칭으로 바뀐다.
      if (event.code === 'Space') {
        event.preventDefault();
        if (!event.repeat) game.startPress();
        return;
      }
      if (event.repeat) return;
      if (event.code === 'KeyE') controls.current.sitRequest = true;
      else if (event.code === 'KeyQ' || event.code === 'Escape') game.stand();
      else if (event.code === 'KeyV') setView(toggleView(view, touch));
      else {
        const emote = WAX_EMOTES[Number(event.code.replace('Digit', '')) - 1];
        if (event.code.startsWith('Digit') && emote) game.emote(emote.kind);
      }
    }
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [started, game, touch, view]);

  useEffect(() => {
    if (!pop) return;
    const timer = setTimeout(() => setPop(null), 650);
    return () => clearTimeout(timer);
  }, [pop]);

  useEffect(() => {
    if (!caught) return;
    const timer = setTimeout(() => setCaught(false), 1800);
    return () => clearTimeout(timer);
  }, [caught]);

  // 앱 전환·전화 등으로 멈춘 소리는 다음 터치·키 입력 때 다시 살린다(iOS는 사용자 입력 안에서만 허용).
  useEffect(() => {
    if (!started) return;
    const resume = () => sound.current?.resume();
    const events = ['pointerdown', 'keydown', 'touchend'] as const;
    events.forEach((name) => window.addEventListener(name, resume, { passive: true }));
    return () => events.forEach((name) => window.removeEventListener(name, resume));
  }, [started]);

  /*
   * 뒤로가기(모바일 제스처 포함)로 나가려 하면 바로 떠나지 않고 나가기 모달을 띄운다.
   * 입장할 때 같은 주소의 기록을 하나 더 쌓아 두고, 뒤로가기로 그 기록이 빠지면 모달을 열고 다시 쌓는다.
   * 탭 닫기는 브라우저가 직접 만든 모달을 허용하지 않아 다루지 않는다.
   */
  useEffect(() => {
    if (!started) return;
    const guard = () =>
      window.history.pushState({ ...window.history.state, waxExitGuard: true }, '');
    if (!window.history.state?.waxExitGuard) guard();
    function back() {
      if (leaving.current || window.history.state?.waxExitGuard) return;
      if (document.pointerLockElement) document.exitPointerLock();
      setExitOpen(true);
      guard();
    }
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, [started]);

  function leave() {
    leaving.current = true;
    setExitOpen(false);
    if (onLeave) {
      // 쌓아 둔 기록만 빼고 같은 페이지에 남는다. 화면을 진입 상태로 되돌리는 건 부모가 한다.
      if (window.history.state?.waxExitGuard) window.history.back();
      onLeave();
      return;
    }
    // 쌓아 둔 기록과 게임 페이지를 함께 건너 이전 페이지로 간다. 이전 페이지가 없으면 그대로 남으므로 홈으로 보낸다.
    window.history.go(-2);
    setTimeout(() => {
      // 쌓아 둔 기록에 그대로 있으면 돌아갈 곳이 없었다는 뜻이다.
      if (window.history.state?.waxExitGuard) window.location.assign(EXIT_FALLBACK);
    }, 400);
  }

  // 둘러보기처럼 서버 명령이 없는 입력도 서버에 알려야 오래 가만히 앉아 둘러보는 사람이 내보내지지 않는다.
  useEffect(() => {
    if (status !== 'connected') return;
    const report = () => game.reportActivity();
    const events = ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart'] as const;
    events.forEach((name) => window.addEventListener(name, report, { passive: true }));
    return () => events.forEach((name) => window.removeEventListener(name, report));
  }, [status, game]);

  // 서버가 본 마지막 입력 시각 기준으로 내보내기 20초 전부터 남은 시간을 알린다.
  const { idleTimeoutMs, lastActiveAt } = game;
  useEffect(() => {
    if (status !== 'connected') {
      setIdleLeft(null);
      return;
    }
    const timer = setInterval(() => {
      const remaining = idleTimeoutMs - (Date.now() - lastActiveAt.current);
      setIdleLeft(remaining <= 20_000 ? Math.max(0, Math.ceil(remaining / 1000)) : null);
    }, 1000);
    return () => clearInterval(timer);
  }, [status, idleTimeoutMs, lastActiveAt]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 2600);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (game.error) setNotice(game.error);
  }, [game.error]);

  useEffect(() => {
    if (game.nameError) setChoosing(true);
  }, [game.nameError]);

  async function start() {
    setStarting(true);
    sound.current ??= new WaxAudio();
    try {
      await sound.current.enable();
    } catch {
      setNotice('소리를 불러오지 못했어요. 소리 없이 시작합니다.');
    }
    setStarting(false);
    leaving.current = false;
    setStarted(true);
    setChoosing(true);
    // 연결해서 추천 닉네임을 받는다. 입장(join)은 모달에서 이름을 고른 뒤에 한다.
    game.prepare();
  }

  function openRanking(tab: WaxRankingTab, trigger: HTMLElement | null) {
    rankingTrigger.current = trigger;
    setRankingTab(tab);
    setRankingOpen(true);
    trackWaxRankingView({ view: RANKING_VIEW[tab], trigger: 'open' });
  }

  function changeRankingTab(tab: WaxRankingTab) {
    setRankingTab(tab);
    trackWaxRankingView({ view: RANKING_VIEW[tab], trigger: 'tab' });
  }

  /** 그룹을 만들어 선택. 기다리는 사이 취소했거나 더 나중에 만든 그룹이 있으면 지금 그룹 유지 */
  async function createGroup(groupName: string, isCancelled = () => false) {
    const request = startCreation();
    const result = await createWaxGroup(groupName);
    if (result.group) {
      trackWaxGroupCreate({ entry: embedded ? 'club' : 'public' });
      if (!isCancelled()) selectCreated(result.group, request);
    }
    return result;
  }

  async function createGroupAndEnter(name: string, groupName: string) {
    const attempt = namingAttempt.current;
    const { group: created, error } = await createGroup(groupName);
    if (!created) return error;
    if (attempt === namingAttempt.current) {
      setJustCreated(created);
      setChoosing(false);
      game.enter(name, created.id);
    }
    return null;
  }

  // 초대받은 팀을 확인하기 전에 입장을 마친 경우. 묻지 않고 넘어가면 어느 팀에 기록되는지 알 수 없어 안내
  useEffect(() => {
    if (missedInvite) toastWarning('이번 판은 지금 팀으로 기록돼요.');
  }, [missedInvite]);

  function enter(name: string) {
    setChoosing(false);
    game.enter(name);
  }

  function cancelNaming() {
    namingAttempt.current += 1;
    // 입장 시도 때 쌓은 뒤로가기 기록을 뺀다. 남기면 진입 화면에서 뒤로가기를 한 번 더 눌러야 이전 페이지로 간다.
    // 빼면서 생기는 popstate를 나가기 시도로 보지 않도록 leaving을 켠다(다음 start에서 끈다).
    if (window.history.state?.waxExitGuard) {
      leaving.current = true;
      window.history.back();
    }
    setChoosing(false);
    setStarted(false);
    game.cancelNaming();
  }

  const recentEjections = (state?.ejections ?? []).filter(
    (event) => (state?.now ?? 0) - event.at < 3200,
  );
  /** 위 가운데(74px)에 안내가 떠 있는지. 좁은 화면에서는 안내가 오른쪽 위 랭킹까지 덮어서 그동안 랭킹을 숨긴다. */
  const topNotice =
    started &&
    (recentEjections.length > 0 ||
      status === 'reconnecting' ||
      Boolean(notice) ||
      idleLeft !== null);

  return (
    <main
      className={cn(
        'bg-container-neutral-alternative overflow-hidden select-none',
        // 서비스 안에서는 입장 전까지 부모 영역만 채우고, 입장하면 GNB(z-70) 위로 화면 전체를 덮는다. 팝업(z-80)보다는 아래다.
        embedded && !started ? 'absolute inset-0' : 'fixed inset-0',
        embedded && started && 'z-[75]',
      )}
      data-testid="wax-game"
      data-ready={sceneReady && Boolean(layout)}
      data-world={game.worldId ?? ''}
      data-room={you?.room ?? ''}
      data-status={you?.status ?? ''}
      data-layer={you?.layer ?? ''}
      data-caughts={you?.caughts ?? ''}
      data-x={you?.x.toFixed(2) ?? ''}
      data-z={you?.z.toFixed(2) ?? ''}
    >
      {started && layout && myId ? (
        <div
          className="absolute inset-0"
          onPointerDown={(event) => {
            // 터치는 화면 드래그가 둘러보기라 공을 직접 누르거나 버튼으로만 깬다.
            if (seatedVariant !== null && event.pointerType === 'mouse' && event.button === 0)
              game.startPress();
          }}
        >
          <Scene
            className="absolute inset-0"
            layout={layout}
            myId={myId}
            latest={game.latest}
            controls={controls}
            heldInput={heldInput}
            view={view}
            roster={roster(state)}
            seatedVariant={seatedVariant}
            onMove={game.sendMove}
            onSit={game.sit}
            onNearSeat={setNear}
            onPressStart={game.startPress}
            onReady={() => setSceneReady(true)}
          />
        </div>
      ) : (
        <div className="from-primary-100 to-container-neutral-alternative absolute inset-0 bg-gradient-to-b" />
      )}

      {/* 상단 바: 가장자리에서 10px. 공유는 브라우저 기능으로 충분해 뺐고 도움말은 아래로 옮겼다. */}
      {started && (
        <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-200 px-[10px] pt-400">
          {/*
            왼쪽 열: 교실 배지 아래 10px에 랭킹 배지를 왼쪽 정렬로 붙인다.
            위 가운데 안내는 가장 긴 문구가 약 440px라 폭 1024px 미만에서 랭킹 배지와 겹친다. 안내가 떠 있는 동안만 숨긴다.
          */}
          <div className="flex min-w-0 flex-col items-start gap-[10px]">
            <ClassroomBadge
              label={room ? `${room.name} ${room.subject}` : '복도'}
              shortLabel={room ? room.name : '복도'}
              href={weethUrl('badge')}
              onLinkClick={() => trackWaxWeethClick({ placement: 'badge' })}
            />
            {sceneReady && layout && you && (
              <WaxRankingHud
                brokenNow={you.bigCracks}
                className={cn(topNotice && 'max-[1023px]:hidden')}
                hasGroup={Boolean(group)}
                onGroupRanking={(trigger) => openRanking('GROUP', trigger)}
              />
            )}
          </div>
          <div className="relative min-w-0">
            <RoomControls
              players={state?.players.length ?? 0}
              muted={muted}
              firstPerson={view === 'first'}
              onToggleMute={() => {
                const next = !muted;
                setMuted(next);
                if (sound.current) sound.current.muted = next;
              }}
              onToggleView={() => setView(toggleView(view, touch))}
              onExit={() => {
                if (document.pointerLockElement) document.exitPointerLock();
                setExitOpen(true);
              }}
            />
          </div>
        </header>
      )}

      {/* GNB 아래 16px 가운데 안내: 쫓겨남, 재연결 */}
      {started && (recentEjections.length > 0 || status === 'reconnecting') && (
        <div className="pointer-events-none absolute inset-x-0 top-[74px] flex flex-col items-center gap-200 px-[10px]">
          {status === 'reconnecting' && (
            <NoticeBadge kind="reconnecting">
              교실을 정비하고 있어요. 다시 연결하는 중...
            </NoticeBadge>
          )}
          {recentEjections.slice(-3).map((event) => (
            <NoticeBadge key={`${event.id}-${event.at}`} kind="ejected">
              {event.name}님이{' '}
              {layout?.rooms.find((candidate) => candidate.id === event.room)?.name}에서 쫓겨났어요
            </NoticeBadge>
          ))}
        </div>
      )}

      {/* 랭킹 배지 아래. 자리에 앉아 있거나 쫓겨남 안내가 여러 줄일 때는 겹치지 않게 숨김 */}
      {started &&
        sceneReady &&
        layout &&
        justCreated &&
        seatedVariant === null &&
        recentEjections.length < 2 && (
          <WaxGroupCreatedNotice
            group={justCreated}
            className="absolute top-[122px] left-1/2 -translate-x-1/2"
            onClose={() => setJustCreated(null)}
          />
        )}

      {/*
        앉기. 모바일: 조이스틱 오른쪽, 조이스틱 바닥보다 21px 위. 좁은 화면에서는 조이스틱(왼쪽 24px + 105px)과 12px 띄운다.
        PC: 키 안내 문구 위 가운데.
      */}
      {started && near && you?.status === 'walking' && layout && (
        <DepthButton
          tone="primary"
          label="앉아서 왁뿌볼 깨기"
          shortcut={touch ? undefined : 'E'}
          className={cn(
            'absolute bottom-[45px] w-[240px]',
            touch
              ? 'right-[14px] max-w-[calc(100%-155px)]'
              : 'left-1/2 max-w-[calc(100%-20px)] -translate-x-1/2',
          )}
          onClick={() => (controls.current.sitRequest = true)}
        />
      )}

      {/* 착석: 교수님 상태는 왁뿌볼 바로 위, 소리 게이지는 오른쪽(PC는 왁뿌볼 옆), 일어나기는 아래. 표현 패널은 숨긴다. */}
      {started && seatedVariant !== null && you && (
        <>
          {professor && (
            <ProfessorAlert
              mode={professor.mode}
              className="pointer-events-none absolute left-1/2 -translate-x-1/2"
              // 왁뿌볼은 3D 장면에서 카메라에 붙어 있어 화면 위치를 장면이 CSS 변수로 알려준다.
              style={{ top: 'calc(var(--wax-ball-top, 55%) - 38px)' }}
            />
          )}
          {/*
            모바일: 문구가 게이지(18px)보다 넓어 함께 가운데 정렬된다. 게이지가 오른쪽 28px 근처에 오도록 맞춘 값.
            PC: 왁뿌볼 오른쪽 40px에 공 높이만큼 세운다. 공의 화면 위치는 장면이 CSS 변수로 알려준다.
          */}
          <NoiseIndicator
            noise={you.noise}
            count={you.layer}
            pc={!touch}
            className={cn(
              'pointer-events-none absolute',
              touch ? 'right-[24.5px] bottom-[118px]' : '-translate-x-1/2',
            )}
            style={touch ? undefined : NOISE_BESIDE_BALL}
            barStyle={touch ? undefined : NOISE_BAR_BALL_HEIGHT}
          />
          <DepthButton
            tone="neutral"
            label={you.status === 'seated' ? '일어나기' : '들켰다…!'}
            shortcut={touch ? undefined : 'Q'}
            className="absolute bottom-[18px] left-1/2 w-[339px] max-w-[calc(100%-20px)] -translate-x-1/2"
            onClick={() => game.stand()}
          />
        </>
      )}

      {/* 걷는 중: 조이스틱(모바일), 키 안내(PC), 감정 표현과 도움말(오른쪽 10px) */}
      {started && seatedVariant === null && (
        <>
          {touch && (
            <div className="absolute bottom-600 left-600">
              <Joystick controlsRef={controls} />
            </div>
          )}
          <p className="typo-caption1 text-text-strong tablet:block pointer-events-none absolute inset-x-0 bottom-400 hidden text-center drop-shadow">
            {touch
              ? '조이스틱으로 걷기 · 화면 드래그로 둘러보기 · 의자를 눌러 앉기'
              : 'WASD 걷기 · Shift 달리기 · 드래그로 둘러보기 · 휠 확대 · E 앉기 · V 시점 · 1~4 표현'}
          </p>
          {sceneReady && layout && (
            <ReactionPanel
              className="absolute top-1/2 right-[10px] -translate-y-1/2"
              onEmote={(kind) => game.emote(kind)}
            />
          )}
          {!(near && you?.status === 'walking') && (
            <HelpButton
              className="absolute right-[10px] bottom-600"
              onClick={() => help.current?.showModal()}
            />
          )}
        </>
      )}

      {/* 깨지는 소리 의성어 */}
      {pop && seatedVariant !== null && (
        <p
          key={pop.key}
          className={cn(
            'pointer-events-none absolute left-1/2 -translate-x-1/2 animate-bounce font-black drop-shadow-lg',
            pop.big
              ? 'text-state-error bottom-[46%] text-[64px]'
              : 'text-text-strong bottom-[40%] text-[36px]',
          )}
        >
          {pop.text}
        </p>
      )}

      {/* 내가 맞았을 때 */}
      {caught && (
        <div className="bg-state-error/10 pointer-events-none absolute inset-0 grid place-items-center">
          <div className="flex flex-col items-center">
            <p className="text-state-error animate-bounce text-[120px] leading-none font-black drop-shadow-lg">
              딱!
            </p>
            {/* 장면 위에서도 분홍 톤이 유지되도록 불투명 배경 위에 에러색 틴트를 겹친다. */}
            <div className="bg-container-neutral mt-400 max-w-[calc(100vw-32px)] rounded-lg">
              <p className="typo-sub2 border-state-error bg-state-error/15 text-state-error rounded-lg border-[3px] px-500 py-300 text-center font-bold">
                교수님한테 걸려서 복도로 쫓겨났어요
              </p>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div
          className={cn(
            glass,
            'typo-body2 text-text-strong absolute top-[74px] left-1/2 -translate-x-1/2 px-400 py-200',
          )}
          role="status"
        >
          {notice}
        </div>
      )}

      {/* 진입 화면: 캐릭터·소리·장면을 준비하는 동안 CTA를 막고 로딩 문구를 돌린다. */}
      {(!started || !sceneReady || !layout) &&
        (status === 'error' || status === 'disconnected' ? (
          <WaxEntryScreen
            loading={false}
            actionLabel={game.errorCode === 'world_full' ? '다른 교실로 입장' : '다시 입장하기'}
            onAction={() => game.join(status !== 'error')}
            error={game.error || undefined}
          />
        ) : (
          <WaxEntryScreen
            loading={!assetsReady || starting || (started && !sceneReady)}
            actionLabel="소리 켜고 입장하기"
            onAction={() => void start()}
            onRanking={started ? undefined : (trigger) => openRanking('DAILY', trigger)}
            onGroup={started || !group ? undefined : (trigger) => openRanking('GROUP', trigger)}
            groupLabel={`${group?.name ?? '우리 팀'} 랭킹`}
            error={game.error || undefined}
          />
        ))}

      {/* 연결이 끊긴 뒤 */}
      {/* 입력이 없어 곧 내보내진다 */}
      {started && idleLeft !== null && (
        <div
          className={cn(
            glass,
            'typo-body2 text-text-strong absolute top-[74px] left-1/2 -translate-x-1/2 px-400 py-200 text-center',
          )}
          role="status"
        >
          아무 입력이 없어서 {idleLeft}초 뒤 교실에서 나가요. 움직이면 계속할 수 있어요.
        </div>
      )}

      {started &&
        sceneReady &&
        layout &&
        (status === 'disconnected' || status === 'error' || status === 'idle') && (
          <div className="bg-container-neutral-alternative/70 absolute inset-0 grid place-items-center backdrop-blur-sm">
            <div className={cn(glass, 'flex flex-col items-center gap-300 p-600')}>
              <p className="typo-sub3 text-text-strong">
                {status === 'idle'
                  ? '오래 움직이지 않아 교실에서 나왔어요'
                  : '교실과 연결이 끊겼어요'}
              </p>
              <button
                className="bg-button-primary typo-button1 text-text-inverse rounded-md px-600 py-300"
                onClick={() => game.join(status !== 'error')}
              >
                다시 입장하기
              </button>
            </div>
          </div>
        )}

      <WaxNicknameDialog
        open={choosing && !askingSwitch}
        suggestion={game.suggestion}
        serverError={game.nameError || undefined}
        group={group}
        onEnter={enter}
        onCreateGroup={createGroupAndEnter}
        onCancel={cancelNaming}
      />
      <WaxGroupSwitchDialog
        open={askingSwitch}
        currentName={group?.name ?? null}
        invitedName={invite?.name ?? ''}
        onSwitch={() => answerInvite(true)}
        onKeep={() => answerInvite(false)}
      />
      <WaxRankingDialog
        open={rankingOpen}
        tab={rankingTab}
        groupId={group?.id ?? null}
        canCreateAnotherGroup={!started}
        onTabChange={changeRankingTab}
        onCreateGroup={async (name, isCancelled) => (await createGroup(name, isCancelled)).error}
        returnFocusRef={rankingTrigger}
        onClose={() => setRankingOpen(false)}
      />
      <WaxHelpDialog
        ref={help}
        weethUrl={weethUrl('help')}
        onWeethClick={() => trackWaxWeethClick({ placement: 'help' })}
      />
      <WaxExitDialog
        open={exitOpen}
        weethUrl={weethUrl('exit')}
        onWeethClick={() => trackWaxWeethClick({ placement: 'exit' })}
        onStay={() => setExitOpen(false)}
        onLeave={leave}
      />
    </main>
  );
}
