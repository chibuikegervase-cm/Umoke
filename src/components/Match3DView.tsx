import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  FastForward,
  FileText,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Trophy,
  Tv,
  Users,
  X,
} from 'lucide-react';
import type { Club, FormationId, LiveMatchCardEvent, Match, Player, PlayMode, TacticalStyle } from '../types/game';
import { FORMATION_LIST, FORMATIONS, TACTICAL_STYLE_LIST, TACTICAL_STYLES } from '../engine/formations';
import { getCrestDataUri } from '../assets/offline/crests';
import { getFlagDataUri } from '../assets/offline/flags';
import { playGoalCheer, playKick, playWhistle } from '../engine/audio';
import { getCompetitionCardRules, getPlayerBanLabelForComp } from '../engine/simulation';
import { TacticsBoardMini } from './TacticsBoardMini';

interface Match3DViewProps {
  match: Match;
  homeClub: Club;
  awayClub: Club;
  homeLineup: Player[];
  awayLineup: Player[];
  homeSuspended?: Player[];
  awaySuspended?: Player[];
  userSide?: 'home' | 'away';
  initialMode: PlayMode;
  tacticsLockedByOwner?: boolean;
  coachName?: string;
  onUpdateTactics?: (teamId: string, tacticId: FormationId, mentality: Club['tacticMentality'], tacticalStyle?: TacticalStyle) => void;
  onOpenClub?: (clubId: string) => void;
  onOpenPlayer?: (playerId: string) => void;
  onFinish: (homeGoals: number, awayGoals: number, mode: PlayMode, liveCards?: LiveMatchCardEvent[]) => void;
  onClose: () => void;
}

interface LiveCommentaryLine {
  id: string;
  minute: number;
  kind: 'kickoff' | 'halftime' | 'goal' | 'chance' | 'save' | 'tactic' | 'card' | 'info' | 'ft';
  cardType?: 'yellow' | 'red';
  text: string;
  team?: 'home' | 'away';
}

const PITCH_W = 54;
const PITCH_L = 84;
const HALF_W = PITCH_W / 2;
const HALF_L = PITCH_L / 2;

const _vec3 = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createPitchTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  const stripeCount = 14;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1c6b36' : '#185c2e';
    ctx.fillRect(0, (i / stripeCount) * 1024, 1024, 1024 / stripeCount + 1);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  for (let i = 0; i < 6000; i++) {
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 6;
  const padX = 56;
  const padY = 48;
  ctx.strokeRect(padX, padY, 1024 - padX * 2, 1024 - padY * 2);
  ctx.beginPath();
  ctx.moveTo(padX, 512);
  ctx.lineTo(1024 - padX, 512);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(512, 512, 96, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(512, 512, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeRect(272, padY, 480, 152);
  ctx.strokeRect(382, padY, 260, 56);
  ctx.strokeRect(272, 1024 - padY - 152, 480, 152);
  ctx.strokeRect(382, 1024 - padY - 56, 260, 56);
  ctx.beginPath();
  ctx.arc(512, padY + 115, 75, 0.22 * Math.PI, 0.78 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(512, 1024 - padY - 115, 75, 1.22 * Math.PI, 1.78 * Math.PI);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createJerseyTexture(
  primary: string,
  secondary: string,
  pattern: string,
  number: number,
  sponsor: string,
  maxAniso: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 256, 256);

  if (pattern === 'stripes') {
    ctx.fillStyle = secondary;
    for (let x = 20; x < 256; x += 48) ctx.fillRect(x, 0, 22, 256);
  } else if (pattern === 'halves') {
    ctx.fillStyle = secondary;
    ctx.fillRect(128, 0, 128, 256);
  } else if (pattern === 'sash') {
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(0, 220);
    ctx.lineTo(220, 0);
    ctx.lineTo(256, 0);
    ctx.lineTo(256, 36);
    ctx.lineTo(36, 256);
    ctx.lineTo(0, 256);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'hoops') {
    ctx.fillStyle = secondary;
    for (let y = 32; y < 256; y += 56) ctx.fillRect(0, y, 256, 24);
  }

  ctx.fillStyle = 'rgba(11,15,20,0.45)';
  ctx.fillRect(28, 86, 200, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(sponsor.slice(0, 10).toUpperCase(), 128, 110);

  ctx.font = 'bold 74px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 6;
  ctx.strokeText(String(number), 128, 198);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(number), 128, 198);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createAdBoardTexture(clubName: string, sponsor: string, accent: string, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1024, 96);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 1024, 8);
  ctx.fillRect(0, 88, 1024, 8);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${clubName.toUpperCase()}   ·   ${sponsor.toUpperCase()}   ·   PITCHCROWN`, 512, 60);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const BOOT_COLORS = ['#111827', '#ef4444', '#facc15', '#38bdf8', '#22c55e', '#f97316', '#f8fafc', '#a855f7'];

function buildHumanAvatar(
  player: Player | undefined,
  club: Club,
  isGk: boolean,
  isControlled: boolean,
  maxAniso: number
): { group: THREE.Group; leftLeg: THREE.Mesh; rightLeg: THREE.Mesh; leftArm: THREE.Mesh; rightArm: THREE.Mesh; ring?: THREE.Mesh } {
  const group = new THREE.Group();
  const seed = hashString(player?.id ?? player?.name ?? 'p');
  const skinColor = player?.avatar.skinTone ?? '#d2996c';
  const hairColor = player?.avatar.hairColor ?? '#1a1a1a';
  const hairStyle = player?.avatar.hairStyle ?? 'shortCrop';
  const beads = player?.avatar.beads ?? 'none';
  const accessories = player?.avatar.accessories ?? [];

  const posHeight = isGk ? 1.07 : player?.pos === 'DEF' ? 1.04 : player?.pos === 'FWD' ? 1.0 : 0.98;
  const heightScale = posHeight + ((seed % 11) - 5) * 0.014;
  const buildScale = 0.93 + ((seed >> 4) % 9) * 0.018;
  const bootColor = BOOT_COLORS[seed % BOOT_COLORS.length];

  const jerseyPrimary = isGk ? club.seasonKits.gkColor : club.seasonKits.homePrimary;
  const jerseySecondary = isGk ? '#0f172a' : club.seasonKits.homeSecondary;
  const jerseyTex = createJerseyTexture(
    jerseyPrimary,
    jerseySecondary,
    club.seasonKits.homePattern,
    player?.squadNumber ?? 9,
    club.seasonKits.sponsorName,
    maxAniso
  );

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.62, metalness: 0.04 });
  const jerseyMat = new THREE.MeshStandardMaterial({ map: jerseyTex, roughness: 0.76, metalness: 0.05 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: jerseyPrimary, roughness: 0.76, metalness: 0.04 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: jerseySecondary, roughness: 0.85, metalness: 0.02 });
  const sockMat = new THREE.MeshStandardMaterial({ color: seed % 2 === 0 ? jerseyPrimary : jerseySecondary, roughness: 0.88 });
  const bootMat = new THREE.MeshStandardMaterial({ color: bootColor, roughness: 0.32, metalness: 0.28 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.88, metalness: 0.03 });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const eyePupilMat = new THREE.MeshBasicMaterial({ color: 0x111827 });

  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.36, depthWrite: false })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  group.add(shadowDisc);

  const body = new THREE.Group();
  body.scale.set(buildScale, heightScale, buildScale);
  group.add(body);

  const thighGeo = new THREE.CylinderGeometry(0.115, 0.095, 0.48, 10);
  const calfGeo = new THREE.CylinderGeometry(0.092, 0.075, 0.42, 10);
  const makeLeg = (x: number) => {
    const leg = new THREE.Mesh(thighGeo, skinMat);
    leg.position.set(x, 0.64, 0);
    leg.castShadow = true;
    const sock = new THREE.Mesh(calfGeo, sockMat);
    sock.position.set(0, -0.34, 0);
    leg.add(sock);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.34), bootMat);
    boot.position.set(0, -0.56, 0.07);
    leg.add(boot);
    return leg;
  };
  const leftLeg = makeLeg(-0.16);
  const rightLeg = makeLeg(0.16);
  body.add(leftLeg, rightLeg);

  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.32, 0.36), shortsMat);
  shorts.position.set(0, 0.92, 0);
  shorts.castShadow = true;
  body.add(shorts);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.27, 0.72, 10), jerseyMat);
  torso.scale.set(1.08, 1, 0.64);
  torso.position.set(0, 1.38, 0);
  torso.castShadow = true;
  body.add(torso);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 6, 12), shortsMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.73, 0);
  body.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.14, 8), skinMat);
  neck.position.set(0, 1.78, 0);
  body.add(neck);

  const makeArm = (side: -1 | 1) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.56, 8), skinMat);
    arm.position.set(side * 0.4, 1.39, 0);
    arm.rotation.z = -side * 0.12;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.088, 0.24, 8), sleeveMat);
    sleeve.position.set(0, 0.18, 0);
    arm.add(sleeve);
    if (side === -1 && accessories.includes('captainArmband')) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.095, 0.09, 10),
        new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 })
      );
      band.position.set(0, 0.06, 0);
      arm.add(band);
    }
    if (accessories.includes('wristTape')) {
      const tape = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.072, 0.08, 8),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 })
      );
      tape.position.set(0, -0.22, 0);
      arm.add(tape);
    }
    if (isGk) {
      const gloveMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 });
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 8), gloveMat);
      g.position.set(0, -0.32, 0);
      arm.add(g);
    }
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  body.add(leftArm, rightArm);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), skinMat);
  head.scale.set(0.96, 1.08, 1.0);
  head.position.set(0, 2.02, 0);
  head.castShadow = true;
  body.add(head);

  [-0.225, 0.225].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), skinMat);
    ear.position.set(ex, 2.01, 0);
    body.add(ear);
  });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.085, 6), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.99, 0.245);
  body.add(nose);

  [-0.082, 0.082].forEach((ex) => {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), eyeWhiteMat);
    ew.position.set(ex, 2.055, 0.21);
    body.add(ew);
    const ep = new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), eyePupilMat);
    ep.position.set(ex, 2.055, 0.232);
    body.add(ep);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.016, 0.02), hairMat);
    brow.position.set(ex, 2.1, 0.22);
    body.add(brow);
  });

  if (accessories.includes('headband')) {
    const hb = new THREE.Mesh(
      new THREE.TorusGeometry(0.235, 0.022, 6, 18),
      new THREE.MeshStandardMaterial({ color: club.primaryColor, roughness: 0.6 })
    );
    hb.rotation.x = Math.PI / 2;
    hb.position.set(0, 2.14, 0);
    body.add(hb);
  }
  if (accessories.includes('tintedVisor')) {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.065, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.12 })
    );
    visor.position.set(0, 2.055, 0.235);
    body.add(visor);
  }

  if (hairStyle !== 'bald') {
    const beadColor =
      beads === 'goldBeads'
        ? 0xfacc15
        : beads === 'whiteBeads'
        ? 0xf8fafc
        : beads === 'clubColorBeads'
        ? club.primaryColor
        : 0xeab308;

    if (hairStyle === 'afro') {
      const afro = new THREE.Mesh(new THREE.SphereGeometry(0.305, 16, 14), hairMat);
      afro.scale.set(1.04, 0.96, 1.02);
      afro.position.set(0, 2.15, -0.02);
      body.add(afro);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), hairMat);
        lobe.position.set(Math.cos(ang) * 0.19, 2.17, Math.sin(ang) * 0.16 - 0.02);
        body.add(lobe);
      }
    } else if (hairStyle === 'curly') {
      const baseCap = new THREE.Mesh(new THREE.SphereGeometry(0.246, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat);
      baseCap.position.set(0, 2.08, -0.01);
      body.add(baseCap);
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), hairMat);
        puff.position.set(Math.cos(ang) * 0.155, 2.21, Math.sin(ang) * 0.145 - 0.01);
        body.add(puff);
      }
      const centerPuff = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), hairMat);
      centerPuff.position.set(0, 2.26, -0.01);
      body.add(centerPuff);
    } else if (hairStyle === 'mohawk') {
      const baseFade = new THREE.Mesh(
        new THREE.SphereGeometry(0.242, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
        new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.95, transparent: true, opacity: 0.5 })
      );
      baseFade.position.set(0, 2.06, -0.01);
      body.add(baseFade);
      for (let s = -2; s <= 2; s++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.18, 8), hairMat);
        spike.position.set(0, 2.27 - Math.abs(s) * 0.016, s * 0.075 - 0.02);
        spike.rotation.x = s * 0.14;
        body.add(spike);
      }
    } else if (hairStyle === 'slickBack') {
      const slick = new THREE.Mesh(new THREE.SphereGeometry(0.248, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
      slick.scale.set(0.98, 0.96, 1.18);
      slick.position.set(0, 2.06, -0.065);
      body.add(slick);
    } else if (hairStyle === 'fade' || hairStyle === 'buzz') {
      const sideMat = new THREE.MeshStandardMaterial({
        color: hairColor,
        roughness: 0.98,
        transparent: true,
        opacity: hairStyle === 'fade' ? 0.42 : 0.68,
      });
      const sideCap = new THREE.Mesh(new THREE.SphereGeometry(0.242, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), sideMat);
      sideCap.position.set(0, 2.07, -0.01);
      body.add(sideCap);
      if (hairStyle === 'fade') {
        const crown = new THREE.Mesh(new THREE.SphereGeometry(0.225, 14, 10), hairMat);
        crown.scale.set(0.96, 0.45, 1.04);
        crown.position.set(0, 2.22, -0.01);
        body.add(crown);
      }
    } else if (hairStyle === 'braids' || hairStyle === 'dreads' || hairStyle === 'ponytail') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
      cap.position.set(0, 2.06, -0.01);
      body.add(cap);
      const strands = hairStyle === 'ponytail' ? 1 : 7;
      for (let i = 0; i < strands; i++) {
        const xOff = strands === 1 ? 0 : (i - 3) * 0.064;
        const strandLen = hairStyle === 'ponytail' ? 0.36 : 0.42 + (i % 2) * 0.05;
        const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.022, strandLen, 8), hairMat);
        strand.position.set(xOff, 1.93, -0.22);
        strand.rotation.x = 0.28;
        strand.rotation.z = strands === 1 ? 0 : (i - 3) * -0.05;
        body.add(strand);
        if (beads !== 'none') {
          const bead = new THREE.Mesh(
            new THREE.CylinderGeometry(0.036, 0.036, 0.05, 8),
            new THREE.MeshStandardMaterial({ color: beadColor, metalness: 0.78, roughness: 0.18 })
          );
          bead.position.set(0, -strandLen * 0.38, 0);
          strand.add(bead);
        }
      }
    } else {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.252, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.53), hairMat);
      cap.scale.set(1.0, 0.96, 1.05);
      cap.position.set(0, 2.075, -0.01);
      body.add(cap);
    }
  }

  // Realistic Jaw-Hugging 3D Beards, Sideburns, Goatees, Mustaches & Stubble
  const fh = player?.avatar.facialHair ?? 'none';
  if (fh === 'beard') {
    const jawBeard = new THREE.Mesh(
      new THREE.SphereGeometry(0.228, 14, 10, -Math.PI * 0.15, Math.PI * 1.3, Math.PI * 0.52, Math.PI * 0.48),
      hairMat
    );
    jawBeard.scale.set(1.02, 0.96, 1.05);
    jawBeard.position.set(0, 1.97, 0.018);
    jawBeard.rotation.y = Math.PI * 0.5;
    body.add(jawBeard);
    const chinFill = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), hairMat);
    chinFill.scale.set(1.12, 0.72, 0.85);
    chinFill.position.set(0, 1.855, 0.155);
    body.add(chinFill);
    const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.125, 4, 8), hairMat);
    stache.rotation.z = Math.PI / 2;
    stache.position.set(0, 1.938, 0.222);
    body.add(stache);
  } else if (fh === 'goatee') {
    const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.115, 4, 8), hairMat);
    stache.rotation.z = Math.PI / 2;
    stache.position.set(0, 1.938, 0.222);
    body.add(stache);
    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), hairMat);
    chin.scale.set(1.0, 0.92, 0.78);
    chin.position.set(0, 1.855, 0.195);
    body.add(chin);
  } else if (fh === 'mustache') {
    const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.13, 4, 8), hairMat);
    stache.rotation.z = Math.PI / 2;
    stache.position.set(0, 1.938, 0.225);
    body.add(stache);
  } else if (fh === 'stubble') {
    const stubMat = new THREE.MeshStandardMaterial({
      color: hairColor,
      roughness: 1,
      transparent: true,
      opacity: 0.42,
    });
    const stub = new THREE.Mesh(
      new THREE.SphereGeometry(0.222, 12, 8, -Math.PI * 0.15, Math.PI * 1.3, Math.PI * 0.56, Math.PI * 0.44),
      stubMat
    );
    stub.scale.set(1.01, 0.95, 1.03);
    stub.position.set(0, 1.975, 0.014);
    stub.rotation.y = Math.PI * 0.5;
    body.add(stub);
  }

  let ring: THREE.Mesh | undefined;
  if (isControlled) {
    ring = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.98, 24),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    group.add(ring);
  }

  return { group, leftLeg, rightLeg, leftArm, rightArm, ring };
}

function buildGoal(zPos: number): THREE.Group {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.5, roughness: 0.25 });
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 7.6, 8), postMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 2.5, zPos);
  g.add(crossbar);

  const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.6, 8), postMat);
  lPost.position.set(-3.8, 1.3, zPos);
  g.add(lPost);

  const rPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.6, 8), postMat);
  rPost.position.set(3.8, 1.3, zPos);
  g.add(rPost);

  const netBack = new THREE.Mesh(
    new THREE.PlaneGeometry(7.6, 2.5),
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  netBack.position.set(0, 1.25, zPos + (zPos > 0 ? 1.8 : -1.8));
  g.add(netBack);

  return g;
}

function pickRandomName(lineup: Player[], posBias?: 'FWD' | 'MID' | 'GK'): string {
  if (!lineup.length) return 'Player';
  if (posBias) {
    const filtered = lineup.filter((p) => p.pos === posBias);
    if (filtered.length) return filtered[Math.floor(Math.random() * filtered.length)].name;
  }
  return lineup[Math.floor(Math.random() * lineup.length)].name;
}

function getTacticalProfile(
  formation: FormationId,
  mentality: Club['tacticMentality'],
  style: TacticalStyle
) {
  const f = FORMATIONS[formation] ?? FORMATIONS['4-3-3'];
  const s = TACTICAL_STYLES[style] ?? TACTICAL_STYLES.balanced;
  const mentAtt =
    mentality === 'allOut' ? 0.34 : mentality === 'attacking' ? 0.18 : mentality === 'defensive' ? -0.18 : 0;
  const mentDef =
    mentality === 'allOut' ? -0.28 : mentality === 'attacking' ? -0.14 : mentality === 'defensive' ? 0.22 : 0;
  const mentLine =
    mentality === 'allOut' ? 10 : mentality === 'attacking' ? 5 : mentality === 'defensive' ? -6 : 0;

  return {
    attBias: mentAtt + f.attMod * 0.045 + s.attMod * 0.055,
    defBias: mentDef + f.defMod * 0.045 + s.defMod * 0.06,
    possBias: s.possessionBonus + f.midMod * 1.4,
    pressShift: s.pressLineShift + mentLine,
    ballPull: s.ballPull,
    compactness: s.compactness,
    shotMult: s.shotRateMult * (mentality === 'allOut' ? 1.25 : mentality === 'defensive' ? 0.8 : 1.0),
    tempoMult: s.tempoMult,
  };
}

export function Match3DView({
  match,
  homeClub,
  awayClub,
  homeLineup,
  awayLineup,
  homeSuspended = [],
  awaySuspended = [],
  userSide = 'home',
  initialMode,
  tacticsLockedByOwner = false,
  coachName,
  onUpdateTactics,
  onOpenClub,
  onOpenPlayer,
  onFinish,
  onClose,
}: Match3DViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const canvas2DRef = useRef<HTMLCanvasElement | null>(null);

  const [mode, setMode] = useState<PlayMode>(initialMode);
  const [preMatchOpen, setPreMatchOpen] = useState(true);
  const [paused, setPaused] = useState(true);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const [dockOpen, setDockOpen] = useState(true);
  const [tacticsOpen, setTacticsOpen] = useState(false);
  const [halftimeOpen, setHalftimeOpen] = useState(false);
  const [homeGoals, setHomeGoals] = useState(0);
  const [awayGoals, setAwayGoals] = useState(0);
  const [minute, setMinute] = useState(1);
  const [bannerText, setBannerText] = useState<string>('');
  const [cameraView, setCameraView] = useState<'broadcast' | 'behind' | 'top'>(
    initialMode === 'playable3D' ? 'behind' : 'broadcast'
  );
  const [ended, setEnded] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);

  const [homeFormation, setHomeFormation] = useState<FormationId>(homeClub.tacticId || '4-3-3');
  const [awayFormation, setAwayFormation] = useState<FormationId>(awayClub.tacticId || '4-3-3');
  const [homeMentality, setHomeMentality] = useState<Club['tacticMentality']>(homeClub.tacticMentality || 'balanced');
  const [awayMentality, setAwayMentality] = useState<Club['tacticMentality']>(awayClub.tacticMentality || 'balanced');
  const [homeStyle, setHomeStyle] = useState<TacticalStyle>(homeClub.tacticalStyle ?? 'balanced');
  const [awayStyle, setAwayStyle] = useState<TacticalStyle>(awayClub.tacticalStyle ?? 'balanced');

  const [stats, setStats] = useState({
    homePoss: 52,
    homeShots: 0,
    awayShots: 0,
    homeOnTarget: 0,
    awayOnTarget: 0,
    homeCorners: 0,
    awayCorners: 0,
    homeXg: 0,
    awayXg: 0,
    homeFouls: 0,
    awayFouls: 0,
    homeYellows: 0,
    awayYellows: 0,
    homeReds: 0,
    awayReds: 0,
  });
  const [matchCards, setMatchCards] = useState<LiveMatchCardEvent[]>([]);
  const [yellowedIds, setYellowedIds] = useState<string[]>([]);
  const [sentOffIds, setSentOffIds] = useState<string[]>([]);

  const [commentary, setCommentary] = useState<LiveCommentaryLine[]>([
    {
      id: 'kickoff',
      minute: 1,
      kind: 'kickoff',
      text: `Kick-off at ${match.neutralVenue ?? homeClub.stadium.name}! ${homeClub.name} (${homeClub.tacticId} · ${TACTICAL_STYLES[homeClub.tacticalStyle ?? 'balanced'].label}) vs ${awayClub.name} (${awayClub.tacticId} · ${TACTICAL_STYLES[awayClub.tacticalStyle ?? 'balanced'].label}).`,
    },
  ]);

  const userClubRef = userSide === 'away' ? awayClub : homeClub;
  const activeFormation = userSide === 'away' ? awayFormation : homeFormation;
  const activeMentality = userSide === 'away' ? awayMentality : homeMentality;
  const activeStyle = userSide === 'away' ? awayStyle : homeStyle;

  const compRules = getCompetitionCardRules(match.competitionType, match.competitionName);

  const is3DMode = mode === 'manage3D' || mode === 'keyActions3D' || mode === 'playable3D';

  const sidesRef = useRef({ homeClub, awayClub, homeLineup, awayLineup });
  useEffect(() => {
    sidesRef.current = { homeClub, awayClub, homeLineup, awayLineup };
  }, [homeClub, awayClub, homeLineup, awayLineup]);

  const stateRef = useRef({
    mode: initialMode,
    paused: true,
    speed: 1,
    cameraView: initialMode === 'playable3D' ? 'behind' : 'broadcast',
    homeGoals: 0,
    awayGoals: 0,
    minute: 1,
    halftimeDone: false,
    ended: false,
    homeFormation: homeClub.tacticId || '4-3-3',
    awayFormation: awayClub.tacticId || '4-3-3',
    homeMentality: homeClub.tacticMentality || 'balanced',
    awayMentality: awayClub.tacticMentality || 'balanced',
    homeStyle: (homeClub.tacticalStyle ?? 'balanced') as TacticalStyle,
    awayStyle: (awayClub.tacticalStyle ?? 'balanced') as TacticalStyle,
    keys: new Set<string>(),
    touchVec: { x: 0, z: 0 },
    kickQueued: false,
    passQueued: false,
    cards: [] as LiveMatchCardEvent[],
    yellowedIds: new Set<string>(),
    sentOffIds: new Set<string>(),
  });

  useEffect(() => {
    stateRef.current.mode = mode;
    stateRef.current.paused = paused;
    stateRef.current.speed = speed;
    stateRef.current.cameraView = cameraView;
    stateRef.current.homeFormation = homeFormation;
    stateRef.current.awayFormation = awayFormation;
    stateRef.current.homeMentality = homeMentality;
    stateRef.current.awayMentality = awayMentality;
    stateRef.current.homeStyle = homeStyle;
    stateRef.current.awayStyle = awayStyle;
  }, [mode, paused, speed, cameraView, homeFormation, awayFormation, homeMentality, awayMentality, homeStyle, awayStyle]);

  const appendCommentary = (line: Omit<LiveCommentaryLine, 'id'>) => {
    setCommentary((prev) => [
      { ...line, id: `${line.minute}_${Math.random().toString(36).slice(2, 7)}` },
      ...prev.slice(0, 80),
    ]);
  };

  useEffect(() => {
    if (!bannerText || bannerText === 'HALF TIME' || bannerText === 'FULL TIME' || bannerText === '2ND HALF') return;
    const t = window.setTimeout(() => setBannerText(''), 2600);
    return () => window.clearTimeout(t);
  }, [bannerText]);

  const triggerHalftimePause = () => {
    const st = stateRef.current;
    if (st.halftimeDone || st.ended) return;
    st.halftimeDone = true;
    st.paused = true;
    st.minute = 45;
    setMinute(45);
    setPaused(true);
    setTacticsOpen(false);
    setHalftimeOpen(true);
    playWhistle();
    setBannerText('HALF TIME');
    appendCommentary({
      minute: 45,
      kind: 'halftime',
      text: `HALF-TIME WHISTLE! ${sidesRef.current.homeClub.shortName} ${st.homeGoals} – ${st.awayGoals} ${sidesRef.current.awayClub.shortName}. Review stats & set 2nd-half tactics.`,
    });
  };

  const handleResumeSecondHalf = () => {
    const st = stateRef.current;
    st.halftimeDone = true;
    st.paused = false;
    setHalftimeOpen(false);
    setPaused(false);
    setBannerText('2ND HALF');
    playWhistle();
    appendCommentary({
      minute: 46,
      kind: 'kickoff',
      text: `Second half underway! ${sidesRef.current.homeClub.shortName} (${st.homeFormation} · ${TACTICAL_STYLES[st.homeStyle].label}) vs ${sidesRef.current.awayClub.shortName} (${st.awayFormation} · ${TACTICAL_STYLES[st.awayStyle].label}).`,
    });
  };

  const applyMinuteTick = (newMin: number, allowAutoGoal = true) => {
    const st = stateRef.current;
    const { homeClub: hC, awayClub: aC, homeLineup: hL, awayLineup: aL } = sidesRef.current;
    const hTact = getTacticalProfile(st.homeFormation, st.homeMentality, st.homeStyle);
    const aTact = getTacticalProfile(st.awayFormation, st.awayMentality, st.awayStyle);
    const possShift = Math.round((hTact.possBias - aTact.possBias) * 0.72);
    const targetPoss = Math.max(25, Math.min(75, 50 + Math.round((hC.reputation - aC.reputation) * 0.35) + possShift));

    const avgShotRate = (hTact.shotMult + aTact.shotMult) * 0.5;
    const chanceRoll = Math.random();
    if (allowAutoGoal && chanceRoll < 0.24 * avgShotRate) {
      const homeAttackShare = Math.max(
        0.24,
        Math.min(
          0.76,
          0.52 + (hTact.attBias - aTact.defBias - (aTact.attBias - hTact.defBias)) * 0.28 + (hC.reputation - aC.reputation) * 0.008
        )
      );
      const isHomeEvent = Math.random() < homeAttackShare;
      const attClub = isHomeEvent ? hC : aC;
      const defClub = isHomeEvent ? aC : hC;
      const attLineup = isHomeEvent ? hL : aL;
      const defLineup = isHomeEvent ? aL : hL;
      const attTact = isHomeEvent ? hTact : aTact;
      const defTact = isHomeEvent ? aTact : hTact;
      const attStyle = isHomeEvent ? st.homeStyle : st.awayStyle;
      const shooter = pickRandomName(attLineup, Math.random() < 0.65 ? 'FWD' : 'MID');
      const keeper = pickRandomName(defLineup, 'GK');

      const goalProb = Math.max(0.09, Math.min(0.34, 0.16 + attTact.attBias * 0.22 - defTact.defBias * 0.2 + (attStyle === 'counterAttack' ? 0.03 : 0)));

      if (Math.random() < goalProb) {
        if (isHomeEvent) {
          st.homeGoals += 1;
          setHomeGoals(st.homeGoals);
        } else {
          st.awayGoals += 1;
          setAwayGoals(st.awayGoals);
        }
        playGoalCheer();
        setBannerText(`GOAL! ${attClub.shortName} · ${shooter}`);
        const styleFlavor =
          attStyle === 'counterAttack'
            ? 'on a blistering counter-attack'
            : attStyle === 'tikiTaka'
            ? 'after a crisp tiki-taka passing sequence'
            : attStyle === 'gegenpressing'
            ? 'after winning the ball high with intense pressing'
            : 'for';
        appendCommentary({
          minute: newMin,
          kind: 'goal',
          team: isHomeEvent ? 'home' : 'away',
          text: `GOAL! ${shooter} finishes ${styleFlavor} ${attClub.name}! (${st.homeGoals}–${st.awayGoals})`,
        });
        setStats((s) => ({
          ...s,
          homePoss: targetPoss,
          homeShots: s.homeShots + (isHomeEvent ? 1 : 0),
          awayShots: s.awayShots + (isHomeEvent ? 0 : 1),
          homeOnTarget: s.homeOnTarget + (isHomeEvent ? 1 : 0),
          awayOnTarget: s.awayOnTarget + (isHomeEvent ? 0 : 1),
          homeXg: Number((s.homeXg + (isHomeEvent ? 0.42 : 0)).toFixed(2)),
          awayXg: Number((s.awayXg + (isHomeEvent ? 0 : 0.42)).toFixed(2)),
        }));
      } else if (Math.random() < 0.56) {
        appendCommentary({
          minute: newMin,
          kind: 'save',
          team: isHomeEvent ? 'home' : 'away',
          text: `Big save! ${keeper} (${defClub.shortName}) tips ${shooter}'s fierce strike away for a corner.`,
        });
        setStats((s) => ({
          ...s,
          homePoss: targetPoss,
          homeShots: s.homeShots + (isHomeEvent ? 1 : 0),
          awayShots: s.awayShots + (isHomeEvent ? 0 : 1),
          homeOnTarget: s.homeOnTarget + (isHomeEvent ? 1 : 0),
          awayOnTarget: s.awayOnTarget + (isHomeEvent ? 0 : 1),
          homeCorners: s.homeCorners + (isHomeEvent ? 1 : 0),
          awayCorners: s.awayCorners + (isHomeEvent ? 0 : 1),
          homeXg: Number((s.homeXg + (isHomeEvent ? 0.16 : 0)).toFixed(2)),
          awayXg: Number((s.awayXg + (isHomeEvent ? 0 : 0.16)).toFixed(2)),
        }));
      } else {
        appendCommentary({
          minute: newMin,
          kind: 'chance',
          team: isHomeEvent ? 'home' : 'away',
          text: `${attClub.shortName} probe forward — ${shooter} curls an effort just wide of the far post.`,
        });
        setStats((s) => ({
          ...s,
          homePoss: targetPoss,
          homeShots: s.homeShots + (isHomeEvent ? 1 : 0),
          awayShots: s.awayShots + (isHomeEvent ? 0 : 1),
          homeXg: Number((s.homeXg + (isHomeEvent ? 0.08 : 0)).toFixed(2)),
          awayXg: Number((s.awayXg + (isHomeEvent ? 0 : 0.08)).toFixed(2)),
        }));
      }
    } else if (newMin % 10 === 0 && newMin !== 45) {
      const side = Math.random() < targetPoss / 100 ? hC : aC;
      const sideStyle = side.id === hC.id ? st.homeStyle : st.awayStyle;
      const flavor =
        sideStyle === 'tikiTaka'
          ? 'string sharp one-touch triangles through midfield'
          : sideStyle === 'gegenpressing'
          ? 'swarm the ball carrier to pin opponents back'
          : sideStyle === 'parkTheBus'
          ? 'hold two compact defensive banks inside their own half'
          : sideStyle === 'counterAttack'
          ? 'absorb pressure and look to spring rapid balls behind the fullbacks'
          : 'dictate the midfield tempo across the flanks';
      appendCommentary({
        minute: newMin,
        kind: 'info',
        text: `${side.name} ${flavor}.`,
      });
      setStats((s) => ({ ...s, homePoss: targetPoss }));
    }

    // Live Discipline Engine: Fouls, Yellow Cards, Second-Yellow Reds & Straight Reds
    const isDerbyLive =
      !match.isInternational &&
      (Boolean(hC.rivals?.includes(aC.id)) || Boolean(aC.rivals?.includes(hC.id)));
    const foulChance = isDerbyLive ? 0.12 : 0.08;
    if (newMin >= 4 && newMin <= 89 && Math.random() < foulChance) {
      const hPress = st.homeStyle === 'gegenpressing' ? 0.56 : 0.5;
      const isHomeFoul = Math.random() < hPress;
      const sideClub = isHomeFoul ? hC : aC;
      const sideLineup = (isHomeFoul ? hL : aL).filter(
        (p) => p.pos !== 'GK' && !st.sentOffIds.has(p.id)
      );
      if (sideLineup.length > 0) {
        const offender = sideLineup[Math.floor(Math.random() * sideLineup.length)];
        const alreadyBooked = st.yellowedIds.has(offender.id);
        const cardRoll = Math.random();
        const straightRedProb = isDerbyLive ? 0.025 : 0.012;
        const yellowProb = isDerbyLive ? 0.42 : 0.32;

        if (cardRoll < straightRedProb) {
          const ev: LiveMatchCardEvent = {
            minute: newMin,
            clubId: sideClub.id,
            playerId: offender.id,
            playerName: offender.name,
            type: 'red',
            secondYellow: false,
          };
          st.cards = [...st.cards, ev];
          st.sentOffIds.add(offender.id);
          setMatchCards([...st.cards]);
          setSentOffIds(Array.from(st.sentOffIds));
          setStats((s) => ({
            ...s,
            homeFouls: s.homeFouls + (isHomeFoul ? 1 : 0),
            awayFouls: s.awayFouls + (isHomeFoul ? 0 : 1),
            homeReds: s.homeReds + (isHomeFoul ? 1 : 0),
            awayReds: s.awayReds + (isHomeFoul ? 0 : 1),
          }));
          playWhistle();
          setBannerText(`RED CARD · ${offender.name} (${sideClub.shortName})`);
          appendCommentary({
            minute: newMin,
            kind: 'card',
            cardType: 'red',
            team: isHomeFoul ? 'home' : 'away',
            text: `RED CARD (${compRules.straightRedBanMatches}-match ban)! ${offender.name} (${sideClub.shortName}) is sent off with a straight red in ${match.competitionName}!`,
          });
        } else if (cardRoll < straightRedProb + yellowProb) {
          const sideYellowsSoFar = st.cards.filter(
            (c) => c.clubId === sideClub.id && c.type === 'yellow'
          ).length;
          if (sideYellowsSoFar < 5) {
            if (alreadyBooked) {
              const ev: LiveMatchCardEvent = {
                minute: newMin,
                clubId: sideClub.id,
                playerId: offender.id,
                playerName: offender.name,
                type: 'red',
                secondYellow: true,
              };
              st.cards = [...st.cards, ev];
              st.sentOffIds.add(offender.id);
              setMatchCards([...st.cards]);
              setSentOffIds(Array.from(st.sentOffIds));
              setStats((s) => ({
                ...s,
                homeFouls: s.homeFouls + (isHomeFoul ? 1 : 0),
                awayFouls: s.awayFouls + (isHomeFoul ? 0 : 1),
                homeReds: s.homeReds + (isHomeFoul ? 1 : 0),
                awayReds: s.awayReds + (isHomeFoul ? 0 : 1),
              }));
              playWhistle();
              setBannerText(`2ND YELLOW · ${offender.name} SENT OFF!`);
              appendCommentary({
                minute: newMin,
                kind: 'card',
                cardType: 'red',
                team: isHomeFoul ? 'home' : 'away',
                text: `RED CARD (2nd Yellow · ${compRules.doubleYellowBanMatches}-match ban)! ${offender.name} (${sideClub.shortName}) picks up a second booking in ${match.competitionName} and marches off!`,
              });
            } else {
              const ev: LiveMatchCardEvent = {
                minute: newMin,
                clubId: sideClub.id,
                playerId: offender.id,
                playerName: offender.name,
                type: 'yellow',
              };
              st.cards = [...st.cards, ev];
              st.yellowedIds.add(offender.id);
              setMatchCards([...st.cards]);
              setYellowedIds(Array.from(st.yellowedIds));
              setStats((s) => ({
                ...s,
                homeFouls: s.homeFouls + (isHomeFoul ? 1 : 0),
                awayFouls: s.awayFouls + (isHomeFoul ? 0 : 1),
                homeYellows: s.homeYellows + (isHomeFoul ? 1 : 0),
                awayYellows: s.awayYellows + (isHomeFoul ? 0 : 1),
              }));
              setBannerText(`YELLOW CARD · ${offender.name} (${sideClub.shortName})`);
              appendCommentary({
                minute: newMin,
                kind: 'card',
                cardType: 'yellow',
                team: isHomeFoul ? 'home' : 'away',
                text: `YELLOW CARD (${match.competitionName}): ${offender.name} (${sideClub.shortName}) booked · ban at ${compRules.yellowBanThreshold} yellows.`,
              });
            }
          } else {
            setStats((s) => ({
              ...s,
              homeFouls: s.homeFouls + (isHomeFoul ? 1 : 0),
              awayFouls: s.awayFouls + (isHomeFoul ? 0 : 1),
            }));
          }
        } else {
          setStats((s) => ({
            ...s,
            homeFouls: s.homeFouls + (isHomeFoul ? 1 : 0),
            awayFouls: s.awayFouls + (isHomeFoul ? 0 : 1),
          }));
        }
      }
    }
  };

  // Text Simulation & 2D Tactical Pitch Simulation Loop (when NOT in 3D WebGL mode, or WebGL unavailable)
  useEffect(() => {
    if (is3DMode && !webglFallback) return;

    playWhistle();
    let rafId = 0;
    let lastTime = performance.now();
    let minuteAcc = stateRef.current.minute;
    let lastLoggedMin = stateRef.current.minute;
    let bannerTimer = 0;

    let ballX = 50;
    let ballY = 50;
    let ballVx = 16;
    let ballVy = 22;

    const step = (now: number) => {
      const dt = Math.min(0.06, (now - lastTime) / 1000);
      lastTime = now;
      const st = stateRef.current;
      const { homeClub: hC, awayClub: aC, homeLineup: hL, awayLineup: aL } = sidesRef.current;
      const hTact = getTacticalProfile(st.homeFormation, st.homeMentality, st.homeStyle);
      const aTact = getTacticalProfile(st.awayFormation, st.awayMentality, st.awayStyle);

      if (!st.paused && !st.ended) {
        const rate = st.mode === 'simText' ? 3.8 : 2.6;
        minuteAcc += dt * st.speed * rate;
        let nextMin = Math.min(90, Math.floor(minuteAcc));

        // Stop cleanly at 45' Half-Time for tactical changes
        if (nextMin >= 45 && !st.halftimeDone) {
          nextMin = 45;
          minuteAcc = 45;
          for (let m = lastLoggedMin + 1; m <= 45; m++) {
            applyMinuteTick(m, m < 45);
          }
          lastLoggedMin = 45;
          triggerHalftimePause();
        } else if (nextMin > lastLoggedMin) {
          for (let m = lastLoggedMin + 1; m <= nextMin; m++) {
            applyMinuteTick(m, true);
          }
          lastLoggedMin = nextMin;
          st.minute = nextMin;
          setMinute(nextMin);
          if (nextMin >= 90) {
            st.ended = true;
            setEnded(true);
            playWhistle();
            setBannerText('FULL TIME');
            appendCommentary({
              minute: 90,
              kind: 'ft',
              text: `Full-Time! Final score: ${hC.name} ${st.homeGoals} – ${st.awayGoals} ${aC.name}.`,
            });
          }
        }

        if (bannerTimer > 0) {
          bannerTimer -= dt;
          if (bannerTimer <= 0) setBannerText('');
        }

        const avgTempo = (hTact.tempoMult + aTact.tempoMult) * 0.5;
        ballX += ballVx * dt * (st.speed * 0.65 + 0.5) * avgTempo;
        ballY += ballVy * dt * (st.speed * 0.65 + 0.5) * avgTempo;
        if (ballX < 6 || ballX > 94) {
          ballVx = -ballVx + (Math.random() - 0.5) * 8;
          ballX = Math.max(6, Math.min(94, ballX));
        }
        if (ballY < 8 || ballY > 92) {
          ballVy = -ballVy + (Math.random() - 0.5) * 8;
          ballY = Math.max(8, Math.min(92, ballY));
        }
      }

      // Draw crisp 2D Tactical Pitch on Canvas when in sim2D mode
      const canvas = canvas2DRef.current;
      if (canvas && (st.mode === 'sim2D' || webglFallback)) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          const stripes = 12;
          for (let i = 0; i < stripes; i++) {
            ctx.fillStyle = i % 2 === 0 ? '#166534' : '#14532d';
            ctx.fillRect((i * w) / stripes, 0, w / stripes + 1, h);
          }

          const pad = 26;
          ctx.strokeStyle = 'rgba(255,255,255,0.72)';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

          ctx.beginPath();
          ctx.moveTo(w / 2, pad);
          ctx.lineTo(w / 2, h - pad);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(w / 2, h / 2, 54, 0, Math.PI * 2);
          ctx.stroke();

          const boxW = (w - pad * 2) * 0.16;
          const boxH = (h - pad * 2) * 0.54;
          ctx.strokeRect(pad, h / 2 - boxH / 2, boxW, boxH);
          ctx.strokeRect(w - pad - boxW, h / 2 - boxH / 2, boxW, boxH);
          ctx.strokeRect(pad, h / 2 - boxH * 0.25, boxW * 0.38, boxH * 0.5);
          ctx.strokeRect(w - pad - boxW * 0.38, h / 2 - boxH * 0.25, boxW * 0.38, boxH * 0.5);

          const hForm = FORMATIONS[st.homeFormation] ?? FORMATIONS['4-3-3'];
          const aForm = FORMATIONS[st.awayFormation] ?? FORMATIONS['4-3-3'];
          const tPhase = now * 0.0025;

          const drawTeam = (
            slots: typeof hForm.slots,
            lineup: Player[],
            club: Club,
            tact: ReturnType<typeof getTacticalProfile>,
            isHome: boolean
          ) => {
            slots.forEach((slot, idx) => {
              const p = lineup[idx % Math.max(1, lineup.length)];
              const isGk = idx === 0;
              // Compactness pulls wingers & lines closer; pressShift pushes line up or down
              const compressedY = isGk ? slot.y : 35 + (slot.y - 35) * tact.compactness + tact.pressShift;
              const rawDepth = isGk ? slot.y : Math.max(14, Math.min(92, compressedY));
              const compressedX = 50 + (slot.x - 50) * (isGk ? 1 : tact.compactness);
              const normX = isHome ? rawDepth : 100 - rawDepth;
              const normY = isHome ? compressedX : 100 - compressedX;
              const ballPull = isGk ? 0.08 : tact.ballPull;
              const driftX = (ballX - normX) * ballPull + Math.sin(tPhase + idx * 1.1) * 1.3;
              const driftY = (ballY - normY) * ballPull + Math.cos(tPhase + idx * 0.8) * 1.3;
              const px = pad + ((normX + driftX) / 100) * (w - pad * 2);
              const py = pad + ((normY + driftY) / 100) * (h - pad * 2);

              const isSentOff = p ? st.sentOffIds.has(p.id) : false;
              const isBooked = p ? st.yellowedIds.has(p.id) && !isSentOff : false;
              ctx.save();
              if (isSentOff) ctx.globalAlpha = 0.28;
              ctx.beginPath();
              ctx.arc(px, py, 13, 0, Math.PI * 2);
              ctx.fillStyle = isGk ? club.seasonKits.gkColor : club.primaryColor;
              ctx.fill();
              ctx.lineWidth = 2.5;
              ctx.strokeStyle = isSentOff ? '#ef4444' : isBooked ? '#facc15' : '#ffffff';
              ctx.stroke();

              ctx.fillStyle = '#ffffff';
              ctx.font = 'bold 10px monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(isSentOff ? 'R' : String(p?.squadNumber ?? idx + 1), px, py);
              ctx.restore();

              if (isBooked || isSentOff) {
                ctx.fillStyle = isSentOff ? '#ef4444' : '#facc15';
                ctx.fillRect(px + 8, py - 14, 7, 10);
              }

              ctx.fillStyle = 'rgba(15,23,42,0.85)';
              const lastName = p ? p.name.split(' ').slice(-1)[0].slice(0, 9) : slot.role;
              ctx.fillRect(px - 26, py + 15, 52, 13);
              ctx.fillStyle = isSentOff ? '#fca5a5' : '#f8fafc';
              ctx.font = '600 9px system-ui, sans-serif';
              ctx.fillText(lastName, px, py + 21.5);
            });
          };

          drawTeam(hForm.slots, hL, hC, hTact, true);
          drawTeam(aForm.slots, aL, aC, aTact, false);

          const bx = pad + (ballX / 100) * (w - pad * 2);
          const by = pad + (ballY / 100) * (h - pad * 2);
          ctx.beginPath();
          ctx.arc(bx, by, 7.5, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#0f172a';
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [is3DMode, webglFallback, match.id]);

  // 3D WebGL Stadium Engine (mounted only in 3D modes)
  useEffect(() => {
    if (!is3DMode) return;
    const container = mountRef.current;
    if (!container) return;

    playWhistle();
    let disposed = false;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (!disposed) setWebglFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 540);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c1726');
    scene.fog = new THREE.Fog('#0c1726', 85, 220);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(48, (container.clientWidth || 960) / (container.clientHeight || 540), 0.1, 400);
    camera.position.set(42, 26, 20);

    const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x164e2e, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    keyLight.position.set(35, 58, 28);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -45;
    keyLight.shadow.camera.right = 45;
    keyLight.shadow.camera.top = 55;
    keyLight.shadow.camera.bottom = -55;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rimLight.position.set(-40, 30, -35);
    scene.add(rimLight);

    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(320, 320),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.95 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.06;
    scene.add(apron);

    const pitchTex = createPitchTexture(maxAniso);
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(PITCH_W, PITCH_L),
      new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.88, metalness: 0.02 })
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.receiveShadow = true;
    scene.add(pitch);

    scene.add(buildGoal(-HALF_L));
    scene.add(buildGoal(HALF_L));

    const adTex = createAdBoardTexture(homeClub.name, homeClub.seasonKits.sponsorName, homeClub.accentColor, maxAniso);
    const adMat = new THREE.MeshStandardMaterial({ map: adTex, roughness: 0.55 });
    const adLeft = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.35, PITCH_L + 4), adMat);
    adLeft.position.set(-HALF_W - 2.5, 0.68, 0);
    scene.add(adLeft);
    const adRight = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.35, PITCH_L + 4), adMat);
    adRight.position.set(HALF_W + 2.5, 0.68, 0);
    scene.add(adRight);

    const tiers = Math.min(3, Math.max(1, Math.ceil(homeClub.stadium.level / 2)));
    const standMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 });
    const accentStandMat = new THREE.MeshStandardMaterial({ color: homeClub.primaryColor, roughness: 0.7 });
    for (let t = 0; t < tiers; t++) {
      const h = 5 + t * 5.2;
      const distOff = t * 5.5;
      const lStand = new THREE.Mesh(new THREE.BoxGeometry(5, h, PITCH_L + 16 + distOff * 2), t === 0 ? accentStandMat : standMat);
      lStand.position.set(-HALF_W - 7.5 - distOff, h / 2, 0);
      scene.add(lStand);
      const rStand = lStand.clone();
      rStand.position.x = HALF_W + 7.5 + distOff;
      scene.add(rStand);
      const nStand = new THREE.Mesh(new THREE.BoxGeometry(PITCH_W + 18 + distOff * 2, h, 5), t === 0 ? accentStandMat : standMat);
      nStand.position.set(0, h / 2, -HALF_L - 8.5 - distOff);
      scene.add(nStand);
      const sStand = nStand.clone();
      sStand.position.z = HALF_L + 8.5 + distOff;
      scene.add(sStand);
    }

    const flagPoleMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.4, roughness: 0.3 });
    const flagClothMat = new THREE.MeshBasicMaterial({ color: homeClub.primaryColor, side: THREE.DoubleSide });
    [
      [-HALF_W + 0.2, -HALF_L + 0.2],
      [HALF_W - 0.2, -HALF_L + 0.2],
      [-HALF_W + 0.2, HALF_L - 0.2],
      [HALF_W - 0.2, HALF_L - 0.2],
    ].forEach(([cx, cz]) => {
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6), flagPoleMat);
      fp.position.set(cx, 0.75, cz);
      scene.add(fp);
      const fc = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.35), flagClothMat);
      fc.position.set(cx + 0.28, 1.32, cz);
      scene.add(fc);
    });
    const dugoutMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.35 });
    [-12, 12].forEach((dz) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.1, 7.5), dugoutMat);
      bench.position.set(-HALF_W - 3.6, 1.05, dz);
      scene.add(bench);
    });

    const poleMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.7, roughness: 0.35 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    [
      [-HALF_W - 14, -HALF_L - 14],
      [HALF_W + 14, -HALF_L - 14],
      [-HALF_W - 14, HALF_L + 14],
      [HALF_W + 14, HALF_L + 14],
    ].forEach(([fx, fz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 28, 8), poleMat);
      pole.position.set(fx, 14, fz);
      scene.add(pole);
      const bank = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.2, 1.4), lampMat);
      bank.position.set(fx, 28, fz);
      bank.lookAt(0, 0, 0);
      scene.add(bank);
    });

    const fanCount = Math.min(420, 120 + tiers * 100);
    const fanGeo = new THREE.BoxGeometry(0.75, 1.1, 0.75);
    const fanMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const crowd = new THREE.InstancedMesh(fanGeo, fanMat, fanCount);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    for (let i = 0; i < fanCount; i++) {
      const side = i % 4;
      if (side === 0) dummy.position.set(-HALF_W - 7.5 - (i % tiers) * 5, 5.6 + (i % tiers) * 5.2, (Math.random() - 0.5) * (PITCH_L + 10));
      else if (side === 1) dummy.position.set(HALF_W + 7.5 + (i % tiers) * 5, 5.6 + (i % tiers) * 5.2, (Math.random() - 0.5) * (PITCH_L + 10));
      else if (side === 2) dummy.position.set((Math.random() - 0.5) * (PITCH_W + 10), 5.6 + (i % tiers) * 5.2, -HALF_L - 8.5 - (i % tiers) * 5);
      else dummy.position.set((Math.random() - 0.5) * (PITCH_W + 10), 5.6 + (i % tiers) * 5.2, HALF_L + 8.5 + (i % tiers) * 5);
      const sc = 0.85 + Math.random() * 0.3;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      crowd.setMatrixAt(i, dummy.matrix);
      color.set(i % 3 === 0 ? homeClub.primaryColor : i % 3 === 1 ? awayClub.primaryColor : '#cbd5e1');
      crowd.setColorAt(i, color);
    }
    crowd.computeBoundingSphere();
    scene.add(crowd);

    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.08 })
    );
    ball.castShadow = true;
    ball.position.set(0, 0.42, 0);
    scene.add(ball);
    const ballVel = new THREE.Vector3(0, 0, 0);

    const homeForm = FORMATIONS[stateRef.current.homeFormation] ?? FORMATIONS['4-3-3'];
    const awayForm = FORMATIONS[stateRef.current.awayFormation] ?? FORMATIONS['4-3-3'];

    interface Actor {
      avatar: ReturnType<typeof buildHumanAvatar>;
      slotIdx: number;
      baseX: number;
      baseZ: number;
      x: number;
      z: number;
      team: 'home' | 'away';
      isGk: boolean;
      phase: number;
    }

    const actors: Actor[] = [];
    for (let i = 0; i < 11; i++) {
      const hs = homeForm.slots[i];
      const bx = ((hs.x - 50) / 50) * (HALF_W - 4);
      const bz = HALF_L - (hs.y / 100) * (PITCH_L - 8);
      const isCtrl = i === 9;
      const hPlayer = homeLineup.length > 0 ? homeLineup[i % homeLineup.length] : undefined;
      const av = buildHumanAvatar(hPlayer, homeClub, i === 0, isCtrl, maxAniso);
      av.group.position.set(bx, 0, bz);
      scene.add(av.group);
      actors.push({ avatar: av, slotIdx: i, baseX: bx, baseZ: bz, x: bx, z: bz, team: 'home', isGk: i === 0, phase: i * 0.7 });

      const as = awayForm.slots[i];
      const abx = -(((as.x - 50) / 50) * (HALF_W - 4));
      const abz = -HALF_L + (as.y / 100) * (PITCH_L - 8);
      const aPlayer = awayLineup.length > 0 ? awayLineup[i % awayLineup.length] : undefined;
      const aav = buildHumanAvatar(aPlayer, awayClub, i === 0, false, maxAniso);
      aav.group.position.set(abx, 0, abz);
      scene.add(aav.group);
      actors.push({ avatar: aav, slotIdx: i, baseX: abx, baseZ: abz, x: abx, z: abz, team: 'away', isGk: i === 0, phase: i * 0.9 + 1.2 });
    }
    const controlledActor = actors.find((a) => a.team === 'home' && a.avatar.ring) ?? actors[0];

    const onKeyDown = (e: KeyboardEvent) => {
      stateRef.current.keys.add(e.key.toLowerCase());
      if (e.key === ' ') {
        e.preventDefault();
        stateRef.current.kickQueued = true;
      }
      if (e.key.toLowerCase() === 'q') {
        stateRef.current.passQueued = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => stateRef.current.keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let lastTime = performance.now();
    let clockAcc = stateRef.current.minute - 1;
    let aiGoalCooldown = 0;
    let bannerTimer = 0;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
          else {
            if (sync) gl.deleteSync(sync);
            if (!disposed) frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 90);
      }
    }

    const triggerBanner = (text: string) => {
      if (disposed) return;
      setBannerText(text);
      bannerTimer = 2.6;
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const st = stateRef.current;
      // Dynamically adjust 3D player formation bases & compactness whenever tactics change!
      const liveHomeForm = FORMATIONS[st.homeFormation] ?? FORMATIONS['4-3-3'];
      const liveAwayForm = FORMATIONS[st.awayFormation] ?? FORMATIONS['4-3-3'];
      const hTact3D = getTacticalProfile(st.homeFormation, st.homeMentality, st.homeStyle);
      const aTact3D = getTacticalProfile(st.awayFormation, st.awayMentality, st.awayStyle);
      actors.forEach((a) => {
        if (a.team === 'home') {
          const sl = liveHomeForm.slots[a.slotIdx];
          const compX = 50 + (sl.x - 50) * (a.isGk ? 1 : hTact3D.compactness);
          const compY = a.isGk ? sl.y : Math.max(14, Math.min(92, 35 + (sl.y - 35) * hTact3D.compactness + hTact3D.pressShift));
          a.baseX = ((compX - 50) / 50) * (HALF_W - 4);
          a.baseZ = HALF_L - (compY / 100) * (PITCH_L - 8);
        } else {
          const sl = liveAwayForm.slots[a.slotIdx];
          const compX = 50 + (sl.x - 50) * (a.isGk ? 1 : aTact3D.compactness);
          const compY = a.isGk ? sl.y : Math.max(14, Math.min(92, 35 + (sl.y - 35) * aTact3D.compactness + aTact3D.pressShift));
          a.baseX = -(((compX - 50) / 50) * (HALF_W - 4));
          a.baseZ = -HALF_L + (compY / 100) * (PITCH_L - 8);
        }
      });

      if (!st.paused && !st.ended) {
        const simDt = dt * (st.mode === 'playable3D' ? 1 : st.speed);
        clockAcc += simDt * (st.mode === 'keyActions3D' ? 5.5 : 2.1);
        if (aiGoalCooldown > 0) aiGoalCooldown -= dt;
        if (bannerTimer > 0) {
          bannerTimer -= dt;
          if (bannerTimer <= 0) setBannerText('');
        }

        let nextMin = Math.min(90, Math.floor(1 + clockAcc));
        if (nextMin >= 45 && !st.halftimeDone) {
          nextMin = 45;
          clockAcc = 44;
          applyMinuteTick(45, false);
          triggerHalftimePause();
        } else if (nextMin !== st.minute) {
          st.minute = nextMin;
          setMinute(nextMin);
          applyMinuteTick(nextMin, false);
          if (nextMin >= 90) {
            st.ended = true;
            setEnded(true);
            playWhistle();
            triggerBanner('FULL TIME');
            appendCommentary({
              minute: 90,
              kind: 'ft',
              text: `Full-Time! ${homeClub.name} ${st.homeGoals} – ${st.awayGoals} ${awayClub.name}.`,
            });
          }
        }

        if (st.mode === 'playable3D') {
          let mx = st.touchVec.x;
          let mz = st.touchVec.z;
          if (st.keys.has('w') || st.keys.has('arrowup')) mz -= 1;
          if (st.keys.has('s') || st.keys.has('arrowdown')) mz += 1;
          if (st.keys.has('a') || st.keys.has('arrowleft')) mx -= 1;
          if (st.keys.has('d') || st.keys.has('arrowright')) mx += 1;
          const mag = Math.hypot(mx, mz);
          const sprint = st.keys.has('shift') ? 1.45 : 1.0;
          if (mag > 0.05) {
            controlledActor.x = THREE.MathUtils.clamp(controlledActor.x + (mx / mag) * 14 * sprint * dt, -HALF_W + 1, HALF_W - 1);
            controlledActor.z = THREE.MathUtils.clamp(controlledActor.z + (mz / mag) * 14 * sprint * dt, -HALF_L + 1, HALF_L - 1);
            controlledActor.avatar.group.rotation.y = Math.atan2(mx, mz);
          }

          const distBall = Math.hypot(ball.position.x - controlledActor.x, ball.position.z - controlledActor.z);
          if (distBall < 2.1 && ballVel.length() < 9) {
            const leadX = controlledActor.x + Math.sin(controlledActor.avatar.group.rotation.y) * 0.9;
            const leadZ = controlledActor.z + Math.cos(controlledActor.avatar.group.rotation.y) * 0.9;
            ball.position.x = THREE.MathUtils.lerp(ball.position.x, leadX, 0.25);
            ball.position.z = THREE.MathUtils.lerp(ball.position.z, leadZ, 0.25);
          }

          if (st.kickQueued) {
            st.kickQueued = false;
            if (distBall < 3.4) {
              playKick();
              ballVel.set((Math.random() - 0.5) * 4 + (0 - ball.position.x) * 0.35, 6.5, -36);
              triggerBanner('SHOT!');
            }
          }
          if (st.passQueued) {
            st.passQueued = false;
            if (distBall < 3.6) {
              playKick();
              ballVel.set(Math.sin(controlledActor.avatar.group.rotation.y) * 20, 2.2, Math.cos(controlledActor.avatar.group.rotation.y) * 20);
            }
          }
        } else {
          const avgTempo3D = (hTact3D.tempoMult + aTact3D.tempoMult) * 0.5;
          if (ballVel.length() < 3.5) {
            const angle = Math.sin(now * 0.0011) * 1.4;
            ballVel.x += Math.sin(angle) * 9 * simDt * avgTempo3D;
            ballVel.z += Math.cos(now * 0.0007) * 13 * simDt * avgTempo3D;
          }
          const avgShot3D = (hTact3D.shotMult + aTact3D.shotMult) * 0.5;
          const tacticalGoalBias = (hTact3D.attBias - aTact3D.defBias) - (aTact3D.attBias - hTact3D.defBias);
          if (aiGoalCooldown <= 0 && Math.random() < (st.mode === 'keyActions3D' ? 0.025 : 0.007) * st.speed * avgShot3D) {
            const homeScored = Math.random() < Math.max(0.26, Math.min(0.76, 0.54 + tacticalGoalBias * 0.35));
            if (homeScored) {
              st.homeGoals += 1;
              setHomeGoals(st.homeGoals);
              triggerBanner(`GOAL! ${homeClub.shortName}`);
              appendCommentary({
                minute: st.minute,
                kind: 'goal',
                team: 'home',
                text: `GOAL! ${pickRandomName(sidesRef.current.homeLineup, 'FWD')} scores for ${homeClub.name}!`,
              });
            } else {
              st.awayGoals += 1;
              setAwayGoals(st.awayGoals);
              triggerBanner(`GOAL! ${awayClub.shortName}`);
              appendCommentary({
                minute: st.minute,
                kind: 'goal',
                team: 'away',
                text: `GOAL! ${pickRandomName(sidesRef.current.awayLineup, 'FWD')} strikes for ${awayClub.name}!`,
              });
            }
            playGoalCheer();
            aiGoalCooldown = 4.5;
            ball.position.set(0, 0.42, 0);
            ballVel.set(0, 0, 0);
          }
        }

        ball.position.addScaledVector(ballVel, dt);
        ballVel.y -= 18 * dt;
        if (ball.position.y < 0.42) {
          ball.position.y = 0.42;
          ballVel.y = -ballVel.y * 0.45;
          ballVel.x *= 0.96;
          ballVel.z *= 0.96;
        }
        if (Math.abs(ball.position.x) < 3.8 && Math.abs(ball.position.z) >= HALF_L - 0.2 && aiGoalCooldown <= 0) {
          if (ball.position.z <= -HALF_L + 0.2) {
            st.homeGoals += 1;
            setHomeGoals(st.homeGoals);
            triggerBanner(`GOAL! ${homeClub.shortName}`);
          } else {
            st.awayGoals += 1;
            setAwayGoals(st.awayGoals);
            triggerBanner(`GOAL! ${awayClub.shortName}`);
          }
          playGoalCheer();
          aiGoalCooldown = 3.0;
          ball.position.set(0, 0.42, 0);
          ballVel.set(0, 0, 0);
        } else {
          if (Math.abs(ball.position.x) > HALF_W - 0.5) {
            ball.position.x = Math.sign(ball.position.x) * (HALF_W - 0.5);
            ballVel.x = -ballVel.x * 0.6;
          }
          if (Math.abs(ball.position.z) > HALF_L - 0.5) {
            ball.position.z = Math.sign(ball.position.z) * (HALF_L - 0.5);
            ballVel.z = -ballVel.z * 0.6;
          }
        }

        const t = now * 0.005;
        actors.forEach((a) => {
          const isUser = st.mode === 'playable3D' && a === controlledActor;
          if (!isUser) {
            const teamPull = a.team === 'home' ? hTact3D.ballPull : aTact3D.ballPull;
            const pull = a.isGk ? 0.12 : teamPull;
            const targetX = a.isGk
              ? THREE.MathUtils.clamp(ball.position.x * 0.35, -5.5, 5.5)
              : a.baseX + (ball.position.x - a.baseX) * pull;
            const targetZ = a.isGk
              ? a.baseZ
              : a.baseZ + (ball.position.z - a.baseZ) * (pull * 0.9);
            a.x = THREE.MathUtils.damp(a.x, targetX, 2.4, dt);
            a.z = THREE.MathUtils.damp(a.z, targetZ, 2.4, dt);
            a.avatar.group.rotation.y = Math.atan2(ball.position.x - a.x, ball.position.z - a.z);
          }
          a.avatar.group.position.set(a.x, 0, a.z);
          const swing = Math.sin(t * 2 + a.phase) * 0.42;
          a.avatar.leftLeg.rotation.x = swing;
          a.avatar.rightLeg.rotation.x = -swing;
          a.avatar.leftArm.rotation.x = -swing * 0.65;
          a.avatar.rightArm.rotation.x = swing * 0.65;
        });

        if (st.cameraView === 'behind' || st.mode === 'playable3D') {
          _vec3.set(controlledActor.x * 0.65, 11.5, controlledActor.z + 18);
          camera.position.lerp(_vec3, 1 - Math.exp(-4.5 * dt));
          camera.lookAt(controlledActor.x * 0.5, 1.2, controlledActor.z - 10);
        } else if (st.cameraView === 'top') {
          _vec3.set(0, 62, 16);
          camera.position.lerp(_vec3, 1 - Math.exp(-3.5 * dt));
          camera.lookAt(0, 0, 0);
        } else {
          _vec3.set(42, 24, ball.position.z * 0.48 + 8);
          camera.position.lerp(_vec3, 1 - Math.exp(-3.2 * dt));
          camera.lookAt(ball.position.x * 0.35, 1, ball.position.z * 0.5);
        }
      }

      renderer.render(scene, camera);
      if (disposed) return;
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      pitchTex.dispose();
      adTex.dispose();
      renderer.dispose();
    };
  }, [is3DMode, webglFallback, match.id]);

  const setTouchDir = (x: number, z: number) => {
    stateRef.current.touchVec = { x, z };
  };

  const handleChangeLiveTactics = (
    nextForm: FormationId,
    nextMent: Club['tacticMentality'],
    nextStyle: TacticalStyle
  ) => {
    if (tacticsLockedByOwner) return;
    if (userSide === 'away') {
      setAwayFormation(nextForm);
      setAwayMentality(nextMent);
      setAwayStyle(nextStyle);
    } else {
      setHomeFormation(nextForm);
      setHomeMentality(nextMent);
      setHomeStyle(nextStyle);
    }
    onUpdateTactics?.(userClubRef.id, nextForm, nextMent, nextStyle);
    appendCommentary({
      minute: stateRef.current.minute,
      kind: 'tactic',
      team: userSide,
      text: `TACTICAL SHIFT: ${userClubRef.shortName} moves to ${nextForm} · ${TACTICAL_STYLES[nextStyle].label} (${nextMent === 'allOut' ? 'All-Out Attack' : nextMent}).`,
    });
  };

  const handleSimToEnd = () => {
    const st = stateRef.current;
    if (st.ended) return;
    st.halftimeDone = true;
    st.paused = false;
    setHalftimeOpen(false);
    setPaused(false);
    for (let m = st.minute + 1; m <= 90; m++) {
      applyMinuteTick(m, true);
    }
    st.minute = 90;
    st.ended = true;
    setMinute(90);
    setEnded(true);
    playWhistle();
    setBannerText('FULL TIME');
    appendCommentary({
      minute: 90,
      kind: 'ft',
      text: `Full-Time! Final score: ${homeClub.name} ${st.homeGoals} – ${st.awayGoals} ${awayClub.name}.`,
    });
  };

  const homeImg = match.isInternational && match.homeFlagCode ? getFlagDataUri(match.homeFlagCode) : getCrestDataUri(homeClub);
  const awayImg = match.isInternational && match.awayFlagCode ? getFlagDataUri(match.awayFlagCode) : getCrestDataUri(awayClub);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#080d14] text-slate-100">
      {/* 3D WebGL Canvas Mount */}
      {is3DMode && <div ref={mountRef} className="absolute inset-0 w-full h-full" />}

      {/* 2D Tactical Simulation View */}
      {(!is3DMode || webglFallback) && mode !== 'simText' && (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-16 bg-gradient-to-b from-[#0b131e] via-[#091812] to-[#080d14] overflow-y-auto">
          <div className="w-full max-w-4xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 px-1">
              <span>
                2D Tactical Sim · <strong className="text-emerald-400">{homeClub.shortName}</strong> {homeFormation} ({TACTICAL_STYLES[homeStyle].label}) vs{' '}
                <strong className="text-sky-400">{awayClub.shortName}</strong> {awayFormation} ({TACTICAL_STYLES[awayStyle].label})
              </span>
              <span className="font-mono tabular-nums text-slate-400">
                Possession {stats.homePoss}% – {100 - stats.homePoss}% · Shots {stats.homeShots} – {stats.awayShots}
              </span>
            </div>
            <div className="rounded-xl border border-emerald-700/40 bg-[#0d3b20] p-2 shadow-2xl">
              <canvas
                ref={canvas2DRef}
                width={900}
                height={520}
                className="w-full h-auto rounded-lg block"
              />
            </div>
            {commentary[0] && (
              <div className="rounded-lg border border-white/10 bg-[#0b1220]/90 px-4 py-2 text-xs flex items-center gap-3">
                <span className="font-mono font-bold text-emerald-400 tabular-nums shrink-0">{commentary[0].minute}&apos;</span>
                <span className="text-slate-200 truncate">{commentary[0].text}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Text-Based Commentary Simulation View */}
      {mode === 'simText' && (
        <div className="relative z-10 flex-1 overflow-y-auto px-4 pt-16 pb-32 bg-[#0b1017]">
          <div className="max-w-4xl mx-auto grid lg:grid-cols-12 gap-5">
            {/* Live Stats Card */}
            <div className="lg:col-span-4 space-y-4">
              <div className="rounded-xl border border-white/10 bg-[#121821] p-4 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Live Match Stats</div>
                {([
                  ['Possession', `${stats.homePoss}%`, `${100 - stats.homePoss}%`, stats.homePoss],
                  ['Total Shots', String(stats.homeShots), String(stats.awayShots), stats.homeShots + stats.awayShots > 0 ? (stats.homeShots / (stats.homeShots + stats.awayShots)) * 100 : 50],
                  ['On Target', String(stats.homeOnTarget), String(stats.awayOnTarget), stats.homeOnTarget + stats.awayOnTarget > 0 ? (stats.homeOnTarget / (stats.homeOnTarget + stats.awayOnTarget)) * 100 : 50],
                  ['Expected Goals (xG)', stats.homeXg.toFixed(2), stats.awayXg.toFixed(2), stats.homeXg + stats.awayXg > 0 ? (stats.homeXg / (stats.homeXg + stats.awayXg)) * 100 : 50],
                  ['Corners', String(stats.homeCorners), String(stats.awayCorners), stats.homeCorners + stats.awayCorners > 0 ? (stats.homeCorners / (stats.homeCorners + stats.awayCorners)) * 100 : 50],
                  ['Fouls', String(stats.homeFouls), String(stats.awayFouls), stats.homeFouls + stats.awayFouls > 0 ? (stats.homeFouls / (stats.homeFouls + stats.awayFouls)) * 100 : 50],
                  ['Yellow Cards', String(stats.homeYellows), String(stats.awayYellows), stats.homeYellows + stats.awayYellows > 0 ? (stats.homeYellows / (stats.homeYellows + stats.awayYellows)) * 100 : 50],
                  ['Red Cards', String(stats.homeReds), String(stats.awayReds), stats.homeReds + stats.awayReds > 0 ? (stats.homeReds / (stats.homeReds + stats.awayReds)) * 100 : 50],
                ] as const).map(([label, hVal, aVal, pct]) => (
                  <div key={label} className="space-y-1">
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span className="font-bold text-emerald-400">{hVal}</span>
                      <span className="font-sans text-slate-400">{label}</span>
                      <span className="font-bold text-sky-400">{aVal}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden flex">
                      <div className="bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
                      <div className="bg-sky-500 flex-1" />
                    </div>
                  </div>
                ))}
                <div className="pt-2 border-t border-white/10 text-[11px] text-slate-400 space-y-1">
                  <div>{homeClub.shortName}: <span className="font-mono text-white">{homeFormation}</span> · {TACTICAL_STYLES[homeStyle].label} · {homeMentality}</div>
                  <div>{awayClub.shortName}: <span className="font-mono text-white">{awayFormation}</span> · {TACTICAL_STYLES[awayStyle].label} · {awayMentality}</div>
                  <div className="pt-1 text-slate-500">
                    Venue: {match.neutralVenue ?? homeClub.stadium.name} ({(match.neutralVenueCapacity ?? homeClub.stadium.capacity).toLocaleString()} seats)
                  </div>
                </div>
              </div>

              {onOpenPlayer && (
                <div className="rounded-xl border border-white/10 bg-[#121821] p-4 space-y-2.5 text-xs">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Starting XI (Tap Player)</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="font-bold text-emerald-400 truncate">{homeClub.shortName}</div>
                      {homeLineup.slice(0, 11).map((p) => {
                        const red = sentOffIds.includes(p.id);
                        const yel = yellowedIds.includes(p.id);
                        return (
                          <button key={p.id} onClick={() => onOpenPlayer(p.id)} className={`flex items-center gap-1.5 w-full text-left truncate text-[11px] hover:underline ${red ? 'text-red-400 line-through' : 'text-slate-300'}`}>
                            <span className="truncate">{p.pos} · {p.name}</span>
                            {red && <span className="inline-block h-2.5 w-2 rounded-[1px] bg-red-500 shrink-0" title="Sent Off" />}
                            {!red && yel && <span className="inline-block h-2.5 w-2 rounded-[1px] bg-yellow-400 shrink-0" title="Yellow Card" />}
                          </button>
                        );
                      })}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="font-bold text-sky-400 truncate">{awayClub.shortName}</div>
                      {awayLineup.slice(0, 11).map((p) => {
                        const red = sentOffIds.includes(p.id);
                        const yel = yellowedIds.includes(p.id);
                        return (
                          <button key={p.id} onClick={() => onOpenPlayer(p.id)} className={`flex items-center gap-1.5 w-full text-left truncate text-[11px] hover:underline ${red ? 'text-red-400 line-through' : 'text-slate-300'}`}>
                            <span className="truncate">{p.pos} · {p.name}</span>
                            {red && <span className="inline-block h-2.5 w-2 rounded-[1px] bg-red-500 shrink-0" title="Sent Off" />}
                            {!red && yel && <span className="inline-block h-2.5 w-2 rounded-[1px] bg-yellow-400 shrink-0" title="Yellow Card" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Live Commentary Feed */}
            <div className="lg:col-span-8 rounded-xl border border-white/10 bg-[#121821] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <FileText className="h-4 w-4 text-emerald-400" /> Live Text Match Commentary
                </h3>
                {!ended && (
                  <button
                    onClick={handleSimToEnd}
                    className="rounded-md bg-emerald-600 hover:bg-emerald-500 px-3 py-1 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                  >
                    Sim to Full-Time
                  </button>
                )}
              </div>
              <div className="space-y-2 max-h-[58vh] overflow-y-auto pr-1">
                {commentary.map((line) => (
                  <div
                    key={line.id}
                    className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-start gap-3 ${
                      line.kind === 'goal'
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-100 font-semibold'
                        : line.kind === 'card' && line.cardType === 'red'
                        ? 'border-red-500/60 bg-red-600/20 text-red-100 font-bold'
                        : line.kind === 'card'
                        ? 'border-yellow-400/55 bg-yellow-500/15 text-yellow-100 font-semibold'
                        : line.kind === 'halftime'
                        ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 font-bold'
                        : line.kind === 'tactic'
                        ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                        : line.kind === 'ft'
                        ? 'border-sky-500/40 bg-sky-500/10 text-sky-100 font-bold'
                        : 'border-white/10 bg-white/[0.03] text-slate-300'
                    }`}
                  >
                    <span className="font-mono font-bold tabular-nums text-emerald-400 w-7 shrink-0">{line.minute}&apos;</span>
                    {line.kind === 'card' && (
                      <span
                        className={`mt-0.5 inline-block h-3.5 w-2.5 rounded-[1px] shrink-0 ${
                          line.cardType === 'red' ? 'bg-red-500' : 'bg-yellow-400'
                        }`}
                      />
                    )}
                    <span className="leading-relaxed">{line.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Crisp Top Scoreboard HUD (no backdrop-blur over WebGL!) */}
      <div className="fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-3 px-4 py-3 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-white/15 bg-[#0b1220]/95 px-4 py-2">
          <button
            type="button"
            onClick={() => !match.isInternational && onOpenClub?.(homeClub.id)}
            className={`flex items-center gap-2 ${!match.isInternational && onOpenClub ? 'hover:underline cursor-pointer' : 'cursor-default'}`}
          >
            <img src={homeImg} alt={homeClub.name} className="h-7 w-7 object-contain" />
            <span className="font-semibold text-sm tracking-tight">{homeClub.shortName}</span>
            {(stats.homeYellows > 0 || stats.homeReds > 0) && (
              <span className="flex items-center gap-1 text-[10px] font-mono tabular-nums">
                {stats.homeYellows > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-yellow-300">
                    <span className="inline-block h-2.5 w-2 rounded-[1px] bg-yellow-400" />
                    {stats.homeYellows}
                  </span>
                )}
                {stats.homeReds > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-red-400">
                    <span className="inline-block h-2.5 w-2 rounded-[1px] bg-red-500" />
                    {stats.homeReds}
                  </span>
                )}
              </span>
            )}
          </button>
          <span className="font-mono text-lg font-bold tabular-nums text-emerald-400">
            {homeGoals} – {awayGoals}
          </span>
          <button
            type="button"
            onClick={() => !match.isInternational && onOpenClub?.(awayClub.id)}
            className={`flex items-center gap-2 ${!match.isInternational && onOpenClub ? 'hover:underline cursor-pointer' : 'cursor-default'}`}
          >
            {(stats.awayYellows > 0 || stats.awayReds > 0) && (
              <span className="flex items-center gap-1 text-[10px] font-mono tabular-nums">
                {stats.awayYellows > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-yellow-300">
                    <span className="inline-block h-2.5 w-2 rounded-[1px] bg-yellow-400" />
                    {stats.awayYellows}
                  </span>
                )}
                {stats.awayReds > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-red-400">
                    <span className="inline-block h-2.5 w-2 rounded-[1px] bg-red-500" />
                    {stats.awayReds}
                  </span>
                )}
              </span>
            )}
            <span className="font-semibold text-sm tracking-tight">{awayClub.shortName}</span>
            <img src={awayImg} alt={awayClub.name} className="h-7 w-7 object-contain" />
          </button>
          <span className="ml-2 border-l border-white/15 pl-3 font-mono text-xs tabular-nums text-slate-300">
            {halftimeOpen ? 'HT 45\'' : `${minute}'`}
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <span className="hidden md:inline text-xs text-slate-300 bg-[#0b1220]/90 border border-white/10 rounded-md px-3 py-1.5">
            {match.competitionName}{match.stageLabel ? ` · ${match.stageLabel}` : ''} · {match.neutralVenue ?? homeClub.stadium.name} ({(match.neutralVenueCapacity ?? homeClub.stadium.capacity).toLocaleString()})
          </span>
          <button
            onClick={() => onFinish(homeGoals, awayGoals, mode, stateRef.current.cards)}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            {ended ? 'Save Result' : 'Finish Match'}
          </button>
          <button
            onClick={onClose}
            aria-label="Close match"
            className="rounded-lg border border-white/15 bg-[#0b1220]/90 p-1.5 text-slate-300 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Live Event Banner (visible across 3D, 2D & Text Sim) */}
      {bannerText && !halftimeOpen && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div
            className={`rounded-lg border px-6 py-2 text-center font-display text-base sm:text-lg font-bold tracking-tight shadow-xl ${
              bannerText.includes('RED CARD') || bannerText.includes('SENT OFF')
                ? 'border-red-500/70 bg-red-950/95 text-red-200'
                : bannerText.includes('YELLOW CARD')
                ? 'border-yellow-400/70 bg-yellow-950/95 text-yellow-200'
                : 'border-amber-400/50 bg-[#0b1220]/95 text-amber-300'
            }`}
          >
            {bannerText}
          </div>
        </div>
      )}

      {/* HALF-TIME TACTICAL TEAM TALK OVERLAY (Stops at 45' in Text, 2D & 3D) */}
      {halftimeOpen && !ended && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4 pointer-events-auto overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl border border-amber-400/40 bg-[#0b1220]/98 p-6 shadow-2xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-400">Half-Time · 45&apos;</div>
                <h2 className="text-xl font-bold mt-0.5">
                  {tacticsLockedByOwner ? 'Half-Time Interval (Coach-Managed)' : 'Half-Time Team Talk & Tactical Changes'}
                </h2>
                <p className="text-xs text-slate-400">
                  {tacticsLockedByOwner
                    ? `Owner Spectator View — Head Coach ${coachName ?? 'Manager'} is directing ${userClubRef.name}'s 2nd-half tactics.`
                    : `${userClubRef.name} · Adjust your formation, tactical playstyle, or mentality before kicking off the 2nd half.`}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-center font-mono">
                <div className="text-[11px] text-slate-400">{homeClub.shortName} vs {awayClub.shortName}</div>
                <div className="text-2xl font-bold text-emerald-400 tabular-nums">{homeGoals} – {awayGoals}</div>
              </div>
            </div>

            {/* 1st-Half Quick Stats Strip */}
            <div className="grid grid-cols-4 gap-2 text-center text-xs rounded-xl border border-white/10 bg-white/[0.03] p-3 font-mono tabular-nums">
              <div>
                <div className="text-[10px] font-sans text-slate-400">Possession</div>
                <div className="font-bold text-emerald-400">{stats.homePoss}% – {100 - stats.homePoss}%</div>
              </div>
              <div>
                <div className="text-[10px] font-sans text-slate-400">Shots</div>
                <div className="font-bold">{stats.homeShots} – {stats.awayShots}</div>
              </div>
              <div>
                <div className="text-[10px] font-sans text-slate-400">On Target</div>
                <div className="font-bold">{stats.homeOnTarget} – {stats.awayOnTarget}</div>
              </div>
              <div>
                <div className="text-[10px] font-sans text-slate-400">xG</div>
                <div className="font-bold text-sky-400">{stats.homeXg.toFixed(2)} – {stats.awayXg.toFixed(2)}</div>
              </div>
            </div>

            {tacticsLockedByOwner ? (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200">
                As Club Owner, senior tactical selections are handled by your Head Coach ({activeFormation} · {TACTICAL_STYLES[activeStyle].label} · {activeMentality}).
              </div>
            ) : (
              <>
                {/* Tactical Style Selector */}
                <div className="space-y-1.5 text-xs">
                  <div className="font-semibold text-slate-300">Tactical Playstyle</div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {TACTICAL_STYLE_LIST.map((ts) => (
                      <button
                        key={ts}
                        onClick={() => handleChangeLiveTactics(activeFormation, activeMentality, ts)}
                        className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                          activeStyle === ts
                            ? 'bg-sky-600 text-white'
                            : 'border border-white/15 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {TACTICAL_STYLES[ts].label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-400">{TACTICAL_STYLES[activeStyle].shortDesc}</p>
                </div>

                {/* Formation Selector (14 Systems) */}
                <div className="space-y-1.5 text-xs">
                  <div className="font-semibold text-slate-300">Formation ({FORMATION_LIST.length} Systems)</div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                    {FORMATION_LIST.map((f) => (
                      <button
                        key={f}
                        onClick={() => handleChangeLiveTactics(f, activeMentality, activeStyle)}
                        className={`rounded-md py-1.5 font-mono text-xs font-semibold transition-colors ${
                          activeFormation === f
                            ? 'bg-emerald-600 text-white'
                            : 'border border-white/15 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Mentality Selector */}
                <div className="space-y-1.5 text-xs">
                  <div className="font-semibold text-slate-300">Mentality</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(['defensive', 'balanced', 'attacking', 'allOut'] as const).map((ment) => (
                      <button
                        key={ment}
                        onClick={() => handleChangeLiveTactics(activeFormation, ment, activeStyle)}
                        className={`rounded-md py-2 capitalize font-semibold transition-colors ${
                          activeMentality === ment
                            ? 'bg-amber-500 text-slate-950'
                            : 'border border-white/15 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {ment === 'allOut' ? 'All-Out Attack' : ment}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-white/10">
              <button
                onClick={handleSimToEnd}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
              >
                Sim 2nd Half → Full-Time
              </button>
              <button
                onClick={handleResumeSecondHalf}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-5 py-2 text-xs font-semibold text-white transition-colors"
              >
                <Play className="h-3.5 w-3.5" /> Start 2nd Half (46&apos;)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Time Action Card */}
      {ended && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4 pointer-events-auto">
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#0b1220]/95 p-6 text-center shadow-2xl">
            <Trophy className="mx-auto mb-2 h-8 w-8 text-amber-400" />
            <h2 className="text-xl font-bold">Full Time</h2>
            <p className="mt-1 text-sm text-slate-400">{match.competitionName}</p>
            <div className="mt-4 flex items-center justify-center gap-6 font-mono text-3xl font-bold tabular-nums">
              <span>{homeClub.shortName} {homeGoals}</span>
              <span className="text-slate-500">–</span>
              <span>{awayGoals} {awayClub.shortName}</span>
            </div>
            {matchCards.length > 0 && (
              <div className="mt-4 rounded-lg border border-white/10 bg-white/[0.04] p-3 text-left text-xs space-y-1 max-h-32 overflow-y-auto">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Disciplinary Summary ({stats.homeYellows + stats.awayYellows}Y · {stats.homeReds + stats.awayReds}R)
                </div>
                {matchCards.map((c, idx) => (
                  <div key={`${c.playerId}_${c.minute}_${idx}`} className="flex items-center gap-2 text-slate-200">
                    <span className="font-mono text-slate-400 w-6">{c.minute}&apos;</span>
                    <span className={`inline-block h-3 w-2 rounded-[1px] shrink-0 ${c.type === 'red' ? 'bg-red-500' : 'bg-yellow-400'}`} />
                    <span className="font-semibold truncate">{c.playerName}</span>
                    <span className="text-slate-400 text-[10px]">
                      {c.type === 'red' ? (c.secondYellow ? '2nd Yellow Red' : 'Straight Red') : 'Yellow'}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <button
              onClick={() => onFinish(homeGoals, awayGoals, mode, stateRef.current.cards)}
              className="mt-6 w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              Confirm Result &amp; Continue
            </button>
          </div>
        </div>
      )}

      {/* Playable 3D Touch Controls */}
      {mode === 'playable3D' && !ended && !halftimeOpen && (
        <div className="fixed bottom-24 inset-x-0 z-20 flex items-end justify-between px-4 pointer-events-none">
          <div className="pointer-events-auto grid grid-cols-3 gap-1.5 opacity-90">
            <div />
            <button onPointerDown={() => setTouchDir(0, -1)} onPointerUp={() => setTouchDir(0, 0)} onPointerLeave={() => setTouchDir(0, 0)} className="h-11 w-11 rounded-lg bg-[#0b1220]/85 border border-white/15 text-xs font-bold">W</button>
            <div />
            <button onPointerDown={() => setTouchDir(-1, 0)} onPointerUp={() => setTouchDir(0, 0)} onPointerLeave={() => setTouchDir(0, 0)} className="h-11 w-11 rounded-lg bg-[#0b1220]/85 border border-white/15 text-xs font-bold">A</button>
            <button onPointerDown={() => setTouchDir(0, 1)} onPointerUp={() => setTouchDir(0, 0)} onPointerLeave={() => setTouchDir(0, 0)} className="h-11 w-11 rounded-lg bg-[#0b1220]/85 border border-white/15 text-xs font-bold">S</button>
            <button onPointerDown={() => setTouchDir(1, 0)} onPointerUp={() => setTouchDir(0, 0)} onPointerLeave={() => setTouchDir(0, 0)} className="h-11 w-11 rounded-lg bg-[#0b1220]/85 border border-white/15 text-xs font-bold">D</button>
          </div>
          <div className="pointer-events-auto flex items-center gap-2">
            <button onClick={() => { stateRef.current.passQueued = true; }} className="h-12 px-4 rounded-lg bg-sky-600/90 hover:bg-sky-500 text-xs font-bold text-white">PASS (Q)</button>
            <button onClick={() => { stateRef.current.kickQueued = true; }} className="h-12 px-4 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-xs font-bold text-white">SHOOT (SPACE)</button>
          </div>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock + Live Tactics Drawer */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[min(1040px,96vw)]">
        {/* Live Tactics, Playstyle & Formation Switcher */}
        {tacticsOpen && !tacticsLockedByOwner && (
          <div className="mb-2 w-full rounded-xl border border-white/15 bg-[#0b1220]/95 p-3.5 space-y-3 shadow-2xl max-h-[60vh] overflow-y-auto">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-400">
                Live Touchline Tactics · {userClubRef.name} ({activeFormation} · {TACTICAL_STYLES[activeStyle].label} · {activeMentality})
              </span>
              <button onClick={() => setTacticsOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="text-[11px] font-semibold text-slate-400">Tactical Playstyle</div>
              <div className="flex flex-wrap gap-1.5">
                {TACTICAL_STYLE_LIST.map((ts) => (
                  <button
                    key={ts}
                    onClick={() => handleChangeLiveTactics(activeFormation, activeMentality, ts)}
                    className={`rounded-md px-2.5 py-1 font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      activeStyle === ts ? 'bg-sky-600 text-white' : 'border border-white/15 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {TACTICAL_STYLES[ts].label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-400">Formation ({FORMATION_LIST.length})</div>
                <div className="flex flex-wrap gap-1.5">
                  {FORMATION_LIST.map((f) => (
                    <button
                      key={f}
                      onClick={() => handleChangeLiveTactics(f, activeMentality, activeStyle)}
                      className={`rounded-md px-2 py-1 font-mono font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        activeFormation === f ? 'bg-emerald-600 text-white' : 'border border-white/15 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-400">Mentality</div>
                <div className="flex flex-wrap gap-1.5">
                  {(['defensive', 'balanced', 'attacking', 'allOut'] as const).map((ment) => (
                    <button
                      key={ment}
                      onClick={() => handleChangeLiveTactics(activeFormation, ment, activeStyle)}
                      className={`rounded-md px-2.5 py-1 capitalize font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        activeMentality === ment ? 'bg-amber-500 text-slate-950' : 'border border-white/15 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {ment === 'allOut' ? 'All-Out Attack' : ment}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        <button
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1 flex items-center gap-1 rounded-t-md border border-b-0 border-white/15 bg-[#0b1220]/90 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
        >
          {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          {dockOpen ? 'Hide Controls' : 'Show Controls'}
        </button>

        {dockOpen && (
          <div className="flex flex-wrap items-center justify-between gap-2 w-full rounded-xl border border-white/15 bg-[#0b1220]/95 px-3 py-2">
            {/* Simulation Mode Switcher (Text, 2D, Manage 3D, Key 3D, Playable 3D) */}
            <div className="flex items-center gap-1 rounded-lg bg-white/5 p-1 overflow-x-auto max-w-full">
              {([
                { id: 'simText', label: 'Text Sim', Icon: FileText },
                { id: 'sim2D', label: '2D Pitch', Icon: Monitor },
                { id: 'manage3D', label: 'Manage 3D', Icon: Tv },
                { id: 'keyActions3D', label: 'Key 3D', Icon: Tv },
                { id: 'playable3D', label: 'Play 3D', Icon: Tv },
              ] as const).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  onClick={() => {
                    setMode(id);
                    if (id === 'playable3D') setCameraView('behind');
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    mode === id ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="h-3 w-3 shrink-0" />
                  {label}
                </button>
              ))}
            </div>

            {/* Playback, Speed & Tactics Trigger */}
            <div className="flex items-center gap-1.5">
              {tacticsLockedByOwner ? (
                <span className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 whitespace-nowrap shrink-0">
                  Coach Tactics ({activeFormation})
                </span>
              ) : (
                <button
                  onClick={() => setTacticsOpen((t) => !t)}
                  className={`flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                    tacticsOpen
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : 'border-white/15 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <Sliders className="h-3.5 w-3.5" />
                  Tactics ({activeFormation})
                </button>
              )}

              <button
                onClick={() => {
                  setPaused(true);
                  setPreMatchOpen(true);
                }}
                className="flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 whitespace-nowrap shrink-0"
              >
                <Users className="h-3.5 w-3.5" />
                Lineups &amp; Rules
              </button>

              <button
                onClick={() => setPaused((p) => !p)}
                className="flex items-center gap-1 rounded-md border border-white/15 px-2.5 py-1 text-xs hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                {paused ? 'Resume' : 'Pause'}
              </button>
              {([1, 2, 4] as const).map((sp) => (
                <button
                  key={sp}
                  onClick={() => setSpeed(sp)}
                  className={`rounded-md px-2 py-1 text-xs font-mono shrink-0 ${
                    speed === sp ? 'bg-amber-500 text-slate-950 font-bold' : 'border border-white/15 text-slate-300'
                  }`}
                >
                  {sp}x
                </button>
              ))}
              <FastForward className="h-3.5 w-3.5 text-slate-500 hidden sm:block" />
            </div>

            {/* Camera Angle (when 3D) */}
            {is3DMode && (
              <div className="flex items-center gap-1">
                {(['broadcast', 'behind', 'top'] as const).map((cv) => (
                  <button
                    key={cv}
                    onClick={() => setCameraView(cv)}
                    className={`rounded-md px-2.5 py-1 text-xs capitalize transition-colors whitespace-nowrap shrink-0 ${
                      cameraView === cv ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {cv}
                  </button>
                ))}
                <button
                  onClick={() => {
                    setMinute(1);
                    stateRef.current.minute = 1;
                    stateRef.current.halftimeDone = false;
                    setHalftimeOpen(false);
                    setEnded(false);
                    stateRef.current.ended = false;
                  }}
                  title="Restart preview"
                  className="ml-1 rounded-md border border-white/15 p-1 text-slate-300 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pre-Match Briefing Overlay: Tactics, Formations, Player Roles, Lineups & Injury/Suspension + Card Rules */}
      {preMatchOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto">
          <div className="w-full max-w-6xl max-h-[94vh] overflow-y-auto rounded-2xl border border-rose-500/35 bg-[#150c10] text-slate-100 shadow-2xl">
            {/* Match Header */}
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-rose-500/25 bg-[#1b0e13]/95 backdrop-blur px-5 py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <img src={homeImg} alt={homeClub.shortName} className="h-8 w-8 object-contain" />
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-rose-400">
                    Pre-Match Briefing · {match.competitionName} {match.stageLabel ? `· ${match.stageLabel}` : ''}
                  </div>
                  <div className="text-base sm:text-lg font-bold flex items-center gap-2 flex-wrap">
                    <span>{homeClub.name}</span>
                    <span className="text-rose-400 text-xs font-mono">VS</span>
                    <span>{awayClub.name}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Venue: {match.neutralVenue ?? homeClub.stadium.name} · {match.date}
                  </div>
                </div>
                <img src={awayImg} alt={awayClub.shortName} className="h-8 w-8 object-contain" />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setPreMatchOpen(false);
                    setPaused(false);
                    try { playWhistle(); } catch { /* audio optional */ }
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg transition-colors"
                >
                  <Play className="h-4 w-4" />
                  {minute > 1 ? 'Back to Match' : 'Kick Off Match'}
                </button>
                <button
                  onClick={onClose}
                  className="rounded-xl border border-white/15 p-2 text-slate-300 hover:text-white hover:bg-white/10"
                  aria-label="Close match"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              {/* Official Competition-Specific Card, Injury & Suspension Rules Strip */}
              <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 font-bold text-rose-300">
                    <ShieldAlert className="h-4 w-4" />
                    {match.competitionName} — Official Card &amp; Suspension Rules
                  </div>
                  <span className="rounded bg-rose-500/20 border border-rose-400/30 px-2 py-0.5 text-[10px] font-mono uppercase text-rose-200">
                    {match.competitionType} Rules
                  </span>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[11px] text-slate-300">
                  <div className="rounded-lg border border-yellow-500/25 bg-yellow-500/10 px-2.5 py-2">
                    <span className="font-bold text-yellow-300 block">Yellow Card Rule</span>
                    {compRules.yellowBanThreshold} yellows accumulated = automatic 1-match ban. {compRules.resetNote}
                  </div>
                  <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-2">
                    <span className="font-bold text-red-300 block">2nd Yellow → Red</span>
                    Two yellows in the same match = sending-off + {compRules.doubleYellowBanMatches}-match ban.
                  </div>
                  <div className="rounded-lg border border-red-600/40 bg-red-600/15 px-2.5 py-2">
                    <span className="font-bold text-red-400 block">Straight Red Card</span>
                    Serious foul or violent conduct = dismissal + {compRules.straightRedBanMatches}-match ban.
                  </div>
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2">
                    <span className="font-bold text-amber-300 block">Auto-Exclusion</span>
                    Players banned for {match.competitionName} are automatically held out of today&apos;s XI.
                  </div>
                </div>
              </div>

              {/* Side-by-side Tactics, Formations, Player Roles & Starting Lineups */}
              <div className="grid lg:grid-cols-2 gap-4">
                <TacticsBoardMini
                  club={{
                    ...homeClub,
                    tacticId: homeFormation,
                    tacticMentality: homeMentality,
                    tacticalStyle: homeStyle,
                  }}
                  lineup={homeLineup}
                  onOpenPlayer={onOpenPlayer}
                  title={`HOME: ${homeClub.name}`}
                />
                <TacticsBoardMini
                  club={{
                    ...awayClub,
                    tacticId: awayFormation,
                    tacticMentality: awayMentality,
                    tacticalStyle: awayStyle,
                  }}
                  lineup={awayLineup}
                  onOpenPlayer={onOpenPlayer}
                  title={`AWAY: ${awayClub.name}`}
                />
              </div>

              {/* Banned, Suspended & Injured Players List (With Names!) */}
              {(() => {
                const bannedEntries = [
                  ...homeSuspended.map((p) => ({ side: homeClub.shortName, p, info: getPlayerBanLabelForComp(p, match.competitionType) })),
                  ...awaySuspended.map((p) => ({ side: awayClub.shortName, p, info: getPlayerBanLabelForComp(p, match.competitionType) })),
                ];
                const injuredInXI = [
                  ...homeLineup.map((p) => ({ side: homeClub.shortName, p })),
                  ...awayLineup.map((p) => ({ side: awayClub.shortName, p })),
                ].filter(({ p }) => (p.injuryDays ?? 0) > 0);

                if (bannedEntries.length === 0 && injuredInXI.length === 0) return (
                  <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-300">
                    No banned or suspended players for either team in {match.competitionName}. Watch yellow card tallies ({compRules.yellowBanThreshold}Y = ban)!
                  </div>
                );
                return (
                  <div className="space-y-2">
                    {bannedEntries.length > 0 && (
                      <div className="rounded-xl border border-red-500/45 bg-red-950/40 px-4 py-3 text-xs space-y-2">
                        <div className="font-bold text-red-300">
                          Banned &amp; Suspended Players Out for {match.competitionName} ({bannedEntries.length})
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {bannedEntries.map(({ side, p, info }) => (
                            <button
                              key={`${side}_${p.id}`}
                              onClick={() => onOpenPlayer?.(p.id)}
                              className="rounded-lg bg-slate-900/90 border border-red-500/35 px-2.5 py-1 text-[11px] font-mono text-left hover:border-red-400"
                            >
                              <span className="text-slate-400">{side} ·</span>{' '}
                              <strong className="text-white font-sans">{p.name}</strong>{' '}
                              <span className="text-red-400 font-bold">
                                BAN {info?.matches ?? p.suspendedMatches ?? 1}m
                              </span>
                              <span className="text-slate-400"> · {info?.reason ?? p.suspensionReason ?? 'Suspended'}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {injuredInXI.length > 0 && (
                      <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs space-y-1">
                        <div className="font-bold text-amber-300">Fitness Warnings in Lineups ({injuredInXI.length})</div>
                        <div className="flex flex-wrap gap-2">
                          {injuredInXI.map(({ side, p }) => (
                            <span key={p.id} className="rounded bg-slate-900/80 border border-white/10 px-2 py-0.5 font-mono text-[11px]">
                              {side} · {p.name}: <strong className="text-amber-400">INJ {p.injuryDays}d</strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
