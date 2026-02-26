import {
  GiBurningMeteor,
  GiVibratingShield,
  GiLightningHelix,
  GiPunchBlast,
  GiCrosshair,
  GiMagicSwirl,
  GiCricketBat,
  GiLaurelsTrophy,
  GiCoinflip,
  GiCrossedSwords,
  GiCrown,
  GiEagleHead,
  GiFireworkRocket,
  GiFire,
  GiSkullCrossedBones,
  GiMicroscope,
  GiBrain,
  GiHawkEmblem,
  GiPodiumWinner,
  GiGamepad,
  GiPartyPopper,
  GiMedal,
  GiRibbonMedal,
  GiStarMedal,
  GiFireGem,
  GiDiamondHard,
} from 'react-icons/gi';
import {
  IoSettingsSharp,
  IoClose,
  IoArrowBack,
  IoSearch,
  IoMic,
  IoMicOff,
  IoVolumeHigh,
  IoWarning,
  IoHourglass,
  IoWifi,
  IoCall,
  IoRefresh,
  IoStatsChart,
  IoCloudDone,
} from 'react-icons/io5';
import {
  FiUser,
  FiLogOut,
  FiEdit2,
  FiBook,
  FiGrid,
  FiLogIn,
  FiUserX,
} from 'react-icons/fi';
import { memo } from 'react';

// ============================================================
// GAME ELEMENT ICONS
// ============================================================
export const ELEMENT_ICONS = Object.freeze({
  Blitz: { Icon: GiBurningMeteor, label: 'Blitz' },
  Guard: { Icon: GiVibratingShield, label: 'Guard' },
  Pace:  { Icon: GiLightningHelix, label: 'Pace' },
  Force: { Icon: GiPunchBlast, label: 'Force' },
  Aim:   { Icon: GiCrosshair, label: 'Aim' },
  Trick: { Icon: GiMagicSwirl, label: 'Trick' },
});

export const ElementIcon = memo(function ElementIcon({ name, size = 24, className = '' }) {
  const config = ELEMENT_ICONS[name];
  if (!config) return null;
  const { Icon } = config;
  return <Icon size={size} className={`drop-shadow-lg ${className}`} />;
});

// ============================================================
// OUTCOME ICONS
// ============================================================
export const OUTCOME_ICONS = Object.freeze({
  '6': { Icon: GiFireworkRocket, label: 'SIX!' },
  '4': { Icon: GiFire, label: 'FOUR!' },
  '2': { Icon: null, label: '2 Runs' },
  '1': { Icon: null, label: '1 Run' },
  '0': { Icon: GiVibratingShield, label: 'Dot Ball' },
  'W': { Icon: GiSkullCrossedBones, label: 'WICKET!' },
});

// ============================================================
// AI STRATEGY ICONS
// ============================================================
export const AI_STRATEGY_ICONS = Object.freeze({
  analyst:   GiMicroscope,
  tactician: GiBrain,
  predator:  GiHawkEmblem,
});

// ============================================================
// RANK TIER ICONS
// ============================================================
export const RANK_ICONS = Object.freeze({
  bronze:   GiMedal,
  silver:   GiRibbonMedal,
  gold:     GiStarMedal,
  platinum: GiFireGem,
  diamond:  GiDiamondHard,
});

// ============================================================
// UI ICONS — re-export for easy access
// ============================================================
export {
  GiCricketBat,
  GiLaurelsTrophy,
  GiCoinflip,
  GiCrossedSwords,
  GiCrown,
  GiEagleHead,
  GiPodiumWinner,
  GiGamepad,
  GiPartyPopper,
  GiFireworkRocket,
  GiFire,
  GiSkullCrossedBones,
  GiVibratingShield,
  IoSettingsSharp,
  IoClose,
  IoArrowBack,
  IoSearch,
  IoMic,
  IoMicOff,
  IoVolumeHigh,
  IoWarning,
  IoHourglass,
  IoWifi,
  IoCall,
  IoRefresh,
  IoStatsChart,
  IoCloudDone,
  FiUser,
  FiLogOut,
  FiEdit2,
  FiBook,
  FiGrid,
  FiLogIn,
  FiUserX,
};
