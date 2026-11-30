'use client';

import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AnimationMixer,
  Box3,
  CylinderGeometry,
  Group,
  LoopOnce,
  LoopRepeat,
  MathUtils,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Sprite,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { roundGeometry } from '@/lib/minigame/waxRounding';
import {
  WAX_ARM_Y,
  WAX_CHARACTER_BONES,
  WAX_CHARACTER_MODEL_HEIGHT,
  WAX_HAND_REACH,
} from '@/lib/minigame/waxCharacterParts';
import { buildWaxProfessorGeometries } from '@/lib/minigame/waxProfessorModel';
import { buildWaxStudentGeometries } from '@/lib/minigame/waxStudentModel';
import { useWaxNameTag } from '@/components/minigame/wax/WaxNameTags';
import { bubbleTexture, reactionBubbleTexture } from '@/components/minigame/wax/waxTextures';
import {
  WAX_BALL_LOOKS,
  WAX_CHARACTERS,
  WAX_EMOTES,
  WAX_PROFESSOR_LOOKS,
  WAX_SCENE,
  WAX_STUDENT_HEIGHT,
  WAX_STUDENT_LOOKS,
  waxCharacterUrl,
} from '@/constants/wax';
import type { RefObject } from 'react';
import type { AnimationAction, AnimationClip, BufferGeometry, Object3D, Texture } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { WaxProfessorFace } from '@/constants/wax';
import type { WaxCharacterBone } from '@/lib/minigame/waxCharacterParts';
import type { WaxEmoteKind } from '@/types/wax';

export type WaxAnimation =
  | 'idle'
  | 'walk'
  | 'sprint'
  | 'sit'
  | 'interact-right'
  | 'attack-melee-right'
  | 'holding-both'
  | 'die'
  | 'jump'
  | 'crouch'
  | 'emote-yes'
  | 'emote-no';

/** 머리 위 말풍선. 상태 표시('!' 등) 또는 플레이어가 보낸 표현이다. */
export type WaxBubble = '!' | '딱!' | '흠…' | WaxEmoteKind;

export interface WaxPose {
  x: number;
  z: number;
  yaw: number;
  y?: number;
  animation: WaxAnimation;
  /** 손에 든 왁뿌볼 종류 */
  holding?: number | null;
  bubble?: WaxBubble | null;
  visible?: boolean;
  /** 교수님 표정(기본·주의·걸림). 학생은 쓰지 않는다. */
  face?: WaxProfessorFace;
}

const models = new Map<string, Promise<GLTF>>();

function loadCharacter(character: string) {
  let promise = models.get(character);
  if (!promise) {
    promise = new GLTFLoader().loadAsync(waxCharacterUrl(character)).then((gltf) => {
      // 각진 로우폴리 모델을 한 번만 둥글게 만든다. 복제본(cloneSkinned)은 이 형상을 함께 쓴다.
      gltf.scene.traverse((child) => {
        const mesh = child as Mesh;
        if (!mesh.isMesh) return;
        const rounded = roundGeometry(mesh.geometry);
        mesh.geometry.dispose();
        mesh.geometry = rounded;
      });
      return gltf;
    });
    models.set(character, promise);
  }
  return promise;
}

/**
 * 게임에 쓰는 캐릭터 GLB를 미리 받고, 학생·교수님 클레이 도형도 모두 만들어 둔다.
 * 시작 버튼은 이 준비가 끝난 뒤 활성화한다. 도형 생성은 메인 스레드에서 시트당 0.1~0.3초 걸려,
 * 게임 중(다른 플레이어가 처음 들어올 때 등)에 만들면 화면이 멈춘다. 그래서 입장 화면에서 만들고,
 * 시트 하나마다 브라우저에 양보해 로딩 화면이 굳지 않게 한다.
 */
export async function preloadWaxCharacters() {
  const [first] = await Promise.all(WAX_CHARACTERS.map(loadCharacter));
  const model = cloneSkinned(first.scene);
  const looks: ClayLook[] = [
    ...WAX_STUDENT_LOOKS.map((_, index) => ({ kind: 'student' as const, index })),
    ...WAX_PROFESSOR_LOOKS.map((_, index) => ({ kind: 'professor' as const, index })),
  ];
  for (const look of looks) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    clayParts(look, model);
  }
}

/**
 * 클레이 도형은 시트마다 한 벌만 만들어 같은 시트의 모든 인스턴스가 함께 쓴다.
 * 처음 불러온 Kenney 모델의 뼈 위치로 만들지만, 8종의 바인드 자세 뼈 위치는 같아(female-c·male-d의
 * leg-right만 0.0013 차이) 다른 캐릭터 모델에 붙여도 어긋나지 않는다. 뼈가 다른 모델을 추가하면 키에 캐릭터를 넣는다.
 */
const studentGeometries = new Map<number, Map<WaxCharacterBone, BufferGeometry>>();
const professorGeometries = new Map<
  number,
  { parts: Map<WaxCharacterBone, BufferGeometry>; faces: Record<WaxProfessorFace, BufferGeometry> }
>();
let clayMaterial: MeshStandardMaterial | null = null;

/** 클레이로 그릴 시트. 학생(WAX_STUDENT_LOOKS)과 교수님(WAX_PROFESSOR_LOOKS) 번호를 구분한다. */
interface ClayLook {
  kind: 'student' | 'professor';
  index: number;
}

/** 각 뼈의 바인드 자세 모델 공간 위치. 뼈에는 회전이 없어 위치만 알면 된다. */
function boneOrigins(model: Object3D) {
  model.updateMatrixWorld(true);
  return Object.fromEntries(
    WAX_CHARACTER_BONES.map((bone) => {
      const node = model.getObjectByName(bone);
      return [bone, node ? node.getWorldPosition(new Vector3()) : new Vector3()];
    }),
  ) as Record<WaxCharacterBone, Vector3>;
}

function clayParts(look: ClayLook, model: Object3D) {
  if (look.kind === 'professor') {
    let built = professorGeometries.get(look.index);
    if (!built) {
      built = buildWaxProfessorGeometries(WAX_PROFESSOR_LOOKS[look.index], boneOrigins(model));
      professorGeometries.set(look.index, built);
    }
    return built;
  }
  let parts = studentGeometries.get(look.index);
  if (!parts) {
    parts = buildWaxStudentGeometries(WAX_STUDENT_LOOKS[look.index], boneOrigins(model));
    studentGeometries.set(look.index, parts);
  }
  return { parts, faces: null };
}

function clayMesh(geometry: BufferGeometry) {
  // 시트의 무광 클레이 질감
  clayMaterial ??= new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
  const mesh = new Mesh(geometry, clayMaterial);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** 교수님 표정 세 벌 중 face만 보이게 한다. */
function showFace(meshes: Map<WaxProfessorFace, Object3D>, face: WaxProfessorFace) {
  for (const [key, mesh] of meshes) mesh.visible = key === face;
}

/**
 * Kenney Mini Characters는 스킨드 메시라 뼈대까지 복제해야 인스턴스마다 따로 움직인다.
 * look이 있으면 원래 메시를 떼어 내고 시트 모양의 클레이 도형을 뼈마다 붙인다(애니메이션은 그대로).
 * 교수님은 표정 세 벌을 머리 뼈에 함께 붙이고, 그중 하나만 보이게 돌려준다.
 */
function prepare(gltf: GLTF, height: number, look: ClayLook | null) {
  const model = cloneSkinned(gltf.scene);
  if (look) {
    const skinned: Object3D[] = [];
    model.traverse((child) => {
      if ((child as Mesh).isMesh) skinned.push(child);
    });
    for (const mesh of skinned) mesh.removeFromParent();
    // 오른손(주먹) 가운데의 오른팔 뼈 기준 위치. 회초리를 이 손에 쥐여 준다.
    const arm = boneOrigins(model)['arm-right'];
    const grip = new Vector3(-WAX_HAND_REACH - arm.x, WAX_ARM_Y - arm.y, -0.018 - arm.z);
    const { parts, faces } = clayParts(look, model);
    for (const [bone, geometry] of parts) model.getObjectByName(bone)?.add(clayMesh(geometry));
    let faceMeshes: Map<WaxProfessorFace, Object3D> | null = null;
    if (faces) {
      const head = model.getObjectByName('head');
      faceMeshes = new Map(
        (Object.keys(faces) as WaxProfessorFace[]).map((face) => {
          const mesh = clayMesh(faces[face]);
          mesh.visible = face === 'default';
          head?.add(mesh);
          return [face, mesh] as const;
        }),
      );
    }
    const scale = height / WAX_CHARACTER_MODEL_HEIGHT;
    model.scale.setScalar(scale);
    return { model, scale, faces: faceMeshes, grip };
  }
  model.traverse((child) => {
    if ((child as Mesh).isMesh) {
      const mesh = child as Mesh;
      mesh.castShadow = true;
      mesh.frustumCulled = false;
    }
  });
  // 원본 팔이 몸에 비해 길어 보여 팔 뼈를 줄인다. 애니메이션은 회전만 바꾸므로 크기는 유지된다.
  for (const side of ['arm-left', 'arm-right']) model.getObjectByName(side)?.scale.setScalar(0.78);
  const size = new Box3().setFromObject(model).getSize(new Vector3()).y || 1;
  const scale = height / size;
  model.scale.setScalar(scale);
  return { model, scale, faces: null, grip: null };
}

/**
 * 이름표 알약의 장면 높이(m). 시안 캡처에서 이름표(23px)가 이전 이름표의 약 2배라 그 비율로 키웠다.
 * 감정 말풍선은 이 높이를 기준으로 시안 비율(23 : 56)에 맞춘다.
 */
const TAG_HEIGHT = 0.26;
/** 교수님(NPC) 이름표는 시안 대상이 아니고 가까이 다가오면 화면을 가려 이전 크기를 유지한다. */
const NPC_TAG_HEIGHT = 0.13;
const EMOTE_SIZE = (TAG_HEIGHT * 56) / 23;
const TAG_Y = 0.25;
/** 감정 말풍선 중심 높이: 이름표 위 4px(시안) 간격 */
const EMOTE_Y = TAG_Y + TAG_HEIGHT / 2 + (TAG_HEIGHT * 4) / 23 + EMOTE_SIZE / 2;

function NameTag({
  name,
  own,
  npc,
  height,
}: {
  name: string;
  own: boolean;
  npc: boolean;
  height: number;
}) {
  const anchor = useRef<Group>(null);
  useWaxNameTag(anchor, name, own, npc ? NPC_TAG_HEIGHT : TAG_HEIGHT);
  return <group ref={anchor} position={[0, height + TAG_Y, 0]} />;
}

const BUBBLES: Record<'!' | '딱!' | '흠…', { text: string; color: string }> = {
  '!': { text: '!', color: '#e53935' },
  '딱!': { text: '딱!', color: '#d84315' },
  '흠…': { text: '흠…', color: '#37474f' },
};

const EMOTE_KINDS = new Set<string>(WAX_EMOTES.map((emote) => emote.kind));

let bubbleTextures: Record<string, Texture> | null = null;

/** 말풍선 텍스처는 캐릭터마다 만들지 않고 한 벌을 함께 쓴다(최대 27명 × 7종이면 GPU 메모리가 크다). */
function sharedBubbleTextures() {
  bubbleTextures ??= {
    ...Object.fromEntries(
      Object.entries(BUBBLES).map(([key, { text, color }]) => [key, bubbleTexture(text, color)]),
    ),
    ...Object.fromEntries(
      WAX_EMOTES.map((emote) => [emote.kind, reactionBubbleTexture(emote.sprite)]),
    ),
  };
  return bubbleTextures;
}

function Bubble({ group, height }: { group: RefObject<Sprite | null>; height: number }) {
  const [textures] = useState(sharedBubbleTextures);
  return (
    <sprite
      ref={group}
      position={[0, height + 0.7, 0]}
      scale={[0.55, 0.55, 1]}
      visible={false}
      renderOrder={21}
      userData={{ textures }}
    >
      {/* 시안 색 그대로 보이도록 톤 매핑을 끈다. */}
      <spriteMaterial depthWrite={false} transparent toneMapped={false} />
    </sprite>
  );
}

/**
 * 둥근 치비 캐릭터(Kenney Mini Characters). 위치는 매 프레임 pose()에서 읽는다.
 * 학생은 look, 교수님은 professor(시트 번호)를 넘겨 클레이 캐릭터로 그린다. 교수님 표정은 pose().face로 바꾼다.
 * 둘 다 없으면 Kenney 모델을 그대로 그린다.
 */
export function WaxCharacter({
  character,
  look,
  professor,
  name,
  own = false,
  height = WAX_STUDENT_HEIGHT,
  smooth = true,
  pose,
  rod = false,
  npc = false,
}: {
  character: string;
  /** WAX_STUDENT_LOOKS 번호. look·professor가 모두 없으면 Kenney 모델을 그대로 그린다. */
  look?: number;
  /** WAX_PROFESSOR_LOOKS 번호. 표정은 pose().face로 바꾼다. */
  professor?: number;
  name?: string;
  own?: boolean;
  height?: number;
  smooth?: boolean;
  pose: () => WaxPose | null;
  rod?: boolean;
  /** 교수님처럼 플레이어가 아닌 캐릭터. 이름표를 작게 그린다. */
  npc?: boolean;
}) {
  const root = useRef<Group>(null);
  const bubble = useRef<Sprite>(null);
  const ball = useRef<Mesh>(null);
  const [rig, setRig] = useState<{
    model: Object3D;
    mixer: AnimationMixer;
    actions: Map<string, AnimationAction>;
    hand: Object3D | null;
    scale: number;
    /** 클레이 모델의 오른손 위치(팔 뼈 기준, 모델 단위). Kenney 모델이면 null */
    grip: Vector3 | null;
  } | null>(null);
  /** 교수님 표정 메시. 매 프레임 보이는 것을 바꾸므로 상태가 아닌 ref에 둔다. */
  const faces = useRef<Map<WaxProfessorFace, Object3D> | null>(null);
  const current = useRef<string>('');
  const initialized = useRef(false);

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    void loadCharacter(character).then((gltf) => {
      if (disposed) return;
      const clay: ClayLook | null =
        professor != null
          ? { kind: 'professor', index: professor }
          : look != null
            ? { kind: 'student', index: look }
            : null;
      const prepared = prepare(gltf, height, clay);
      const { model, scale, grip } = prepared;
      faces.current = prepared.faces;
      const mixer = new AnimationMixer(model);
      const actions = new Map(
        gltf.animations.map((clip: AnimationClip) => [clip.name, mixer.clipAction(clip)]),
      );
      for (const once of ['attack-melee-right', 'die']) {
        const action = actions.get(once);
        if (action) action.setLoop(LoopOnce, 1).clampWhenFinished = true;
      }
      setRig({
        model,
        mixer,
        actions,
        hand: model.getObjectByName('arm-right') ?? null,
        scale,
        grip,
      });
      cleanup = () => mixer.stopAllAction();
    });
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [character, height, look, professor]);

  useFrame((_, delta) => {
    const group = root.current;
    const next = pose();
    if (!group || !next) return;
    group.visible = next.visible !== false;
    const y = next.y ?? 0;
    if (!initialized.current || !smooth) {
      group.position.set(next.x, y, next.z);
      group.rotation.y = next.yaw;
      initialized.current = true;
    } else {
      group.position.x = MathUtils.damp(group.position.x, next.x, 12, delta);
      group.position.z = MathUtils.damp(group.position.z, next.z, 12, delta);
      group.position.y = MathUtils.damp(group.position.y, y, 12, delta);
      // 가장 짧은 방향으로 회전한다.
      const diff = Math.atan2(
        Math.sin(next.yaw - group.rotation.y),
        Math.cos(next.yaw - group.rotation.y),
      );
      group.rotation.y += diff * (1 - Math.exp(-14 * delta));
    }
    if (rig) {
      if (faces.current) showFace(faces.current, next.face ?? 'default');
      if (current.current !== next.animation) {
        const action = rig.actions.get(next.animation);
        const previous = rig.actions.get(current.current);
        if (action) {
          action.reset();
          if (next.animation !== 'attack-melee-right' && next.animation !== 'die')
            action.setLoop(LoopRepeat, Infinity);
          action.fadeIn(0.18).play();
          previous?.fadeOut(0.18);
          current.current = next.animation;
        }
      }
      rig.mixer.update(delta);
    }
    if (ball.current) {
      ball.current.visible = next.holding != null;
      if (next.holding != null) {
        const ballLook = WAX_BALL_LOOKS[next.holding % WAX_BALL_LOOKS.length];
        (ball.current.material as MeshLambertMaterial).color.set(ballLook.layers[0]);
      }
    }
    if (bubble.current) {
      const textures = bubble.current.userData.textures as Record<string, Texture>;
      // 화면에서 고를 수 없는 표현(thumbs)은 그릴 말풍선이 없어 숨긴다.
      const map = next.bubble ? textures[next.bubble] : undefined;
      bubble.current.visible = Boolean(map);
      if (map) {
        if (bubble.current.material.map !== map) {
          bubble.current.material.map = map;
          bubble.current.material.needsUpdate = true;
        }
        // 감정 말풍선은 이름표 바로 위에 시안 크기로, 경고 말풍선("!", "딱!")은 기존처럼 크게 띄운다.
        const emote = EMOTE_KINDS.has(next.bubble ?? '');
        bubble.current.scale.setScalar(emote ? EMOTE_SIZE : 0.55);
        bubble.current.position.y =
          height + (emote ? EMOTE_Y : 0.7) + Math.sin(performance.now() / 120) * 0.03;
      }
    }
  });

  return (
    <group ref={root}>
      {rig && <primitive object={rig.model} />}
      {rig?.hand && rod && <RodAttachment hand={rig.hand} scale={rig.scale} grip={rig.grip} />}
      {/* 앉아서 무릎 위에 쥔 왁뿌볼 */}
      <mesh ref={ball} position={[0, height * 0.42, 0.2]} visible={false} castShadow>
        <sphereGeometry args={[0.075, 20, 14]} />
        <meshLambertMaterial color={WAX_SCENE.skin} />
      </mesh>
      {name && <NameTag name={name} own={own} npc={npc} height={height} />}
      <Bubble group={bubble} height={height} />
    </group>
  );
}

/** 클레이 교수님 회초리 길이(m). 시트처럼 손에 쥔 짧은 막대다. */
const CLAY_ROD_LENGTH = 0.55;
/** 회초리를 쥐는 곳: 아래 끝에서 이 비율만큼 올라간 지점 */
const CLAY_ROD_GRIP = 0.3;
/**
 * 클레이 교수님 회초리 방향(오른팔 뼈 기준). 대기 자세에서 시트처럼 주먹에서 앞·위로 비스듬히 선다.
 * 팔이 내려가 있을 때 +x는 위(어깨 쪽), +z는 앞이다.
 */
const CLAY_ROD_AXIS = new Vector3(0.5, 0.25, 0.83).normalize();
const ROD_TILT = Math.PI / 2.4;

/**
 * 교수님 오른손의 회초리. 팔 뼈에 붙여 휘두르는 애니메이션을 따라간다. 크기는 미터 단위로 맞춘다.
 * grip(클레이 모델의 손 위치)이 있으면 그 손에 쥐이고, 없으면 Kenney 모델에 맞춘 원래 자리에 둔다.
 */
function RodAttachment({
  hand,
  scale,
  grip,
}: {
  hand: Object3D;
  scale: number;
  grip: Vector3 | null;
}) {
  useEffect(() => {
    const holder = new Group();
    // 뼈 좌표는 모델 단위(키 약 0.75)라 미터로 되돌린다.
    holder.scale.setScalar(1 / scale);
    const length = grip ? CLAY_ROD_LENGTH : 0.95;
    const geometry = new CylinderGeometry(0.018, 0.028, length, 6);
    const material = new MeshLambertMaterial({ color: WAX_SCENE.rod });
    const rod = new Mesh(geometry, material);
    if (grip) {
      rod.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), CLAY_ROD_AXIS);
      // 막대 축 방향으로 가운데를 옮겨, 쥐는 곳이 손 가운데에 오게 한다.
      rod.position
        .copy(grip)
        .multiplyScalar(scale)
        .addScaledVector(CLAY_ROD_AXIS, length * (0.5 - CLAY_ROD_GRIP));
    } else {
      rod.rotation.x = ROD_TILT;
      rod.position.set(-0.04, -0.2, 0.42);
    }
    rod.castShadow = true;
    holder.add(rod);
    hand.add(holder);
    return () => {
      hand.remove(holder);
      geometry.dispose();
      material.dispose();
    };
  }, [hand, scale, grip]);
  return null;
}
