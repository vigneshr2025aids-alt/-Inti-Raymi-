import './styles/theme.css';
import './styles/layout.css';
import './styles/animations.css';

import { SoundEngine } from './audio/audio.js';
import { GameEngine } from './game/engine.js';
import { InputController } from './game/input.js';
import { LEVELS, getLevelById } from './game/levels.js';
import { GameRenderer } from './game/renderer.js';
import {
  createInitialProgress,
  loadProgress,
  recordLevelCompletion,
  saveProgress
} from './game/state.js';
import { mountGameplayScreen, updateGameplayHud } from './ui/hud.js';
import {
  renderCreditsScreen,
  renderHowToPlayScreen,
  renderLevelSelectScreen,
  renderMainMenu
} from './ui/menu.js';
import {
  clearOverlayModal,
  renderFinalVictoryScreen,
  showCompletionOverlay,
  showPauseOverlay,
  showRetryOverlay
} from './ui/screens.js';
import { renderSettingsScreen } from './ui/settings.js';

const root = document.getElementById('screen-root');
const audio = new SoundEngine();

let progress = loadProgress(localStorage, LEVELS.length);
let currentScreen = 'menu'; // 'menu' | 'levels' | 'howto' | 'settings' | 'credits' | 'game' | 'victory'
let returnFromSettings = 'menu';
let activeEngine = null;
let activeInput = null;
let hudRefs = null;
let lastLevelResult = null;

function applySettingsSideEffects() {
  audio.setSoundEnabled(progress.settings.soundEnabled);
  audio.setMusicEnabled(progress.settings.musicEnabled);
  document.documentElement.dataset.reducedMotion = progress.settings.reducedMotion ? 'true' : 'false';
}

function updateSetting(key, value) {
  progress = {
    ...progress,
    settings: {
      ...progress.settings,
      [key]: value
    }
  };
  saveProgress(progress);
  applySettingsSideEffects();
  return progress.settings;
}

function teardownGameplay() {
  if (activeInput) {
    activeInput.destroy();
    activeInput = null;
  }
  if (activeEngine) {
    activeEngine.stop();
    activeEngine = null;
  }
  hudRefs = null;
}

function navigateToMenu() {
  teardownGameplay();
  currentScreen = 'menu';
  renderMainMenu(root, {
    progress,
    onAction: (action, levelArg) => {
      audio.unlock();
      audio.playUiClick();
      if (action === 'play') {
        startLevelScreen(levelArg ?? 1);
      } else if (action === 'levels') {
        navigateToLevels();
      } else if (action === 'howto') {
        currentScreen = 'howto';
        renderHowToPlayScreen(root, {
          onBack: () => {
            audio.playUiClick();
            navigateToMenu();
          }
        });
      } else if (action === 'settings') {
        returnFromSettings = 'menu';
        navigateToSettings();
      } else if (action === 'toggle-sound') {
        updateSetting('soundEnabled', !progress.settings.soundEnabled);
        navigateToMenu();
      } else if (action === 'credits') {
        currentScreen = 'credits';
        renderCreditsScreen(root, {
          onBack: () => {
            audio.playUiClick();
            navigateToMenu();
          }
        });
      }
    }
  });
}

function navigateToLevels() {
  teardownGameplay();
  currentScreen = 'levels';
  renderLevelSelectScreen(root, {
    progress,
    onStartLevel: (lvlId) => {
      audio.unlock();
      audio.playUiClick();
      startLevelScreen(lvlId);
    },
    onBack: () => {
      audio.playUiClick();
      navigateToMenu();
    },
    onOpenVictory: () => {
      audio.playUiClick();
      navigateToVictory();
    }
  });
}

function navigateToSettings() {
  teardownGameplay();
  currentScreen = 'settings';
  renderSettingsScreen(root, {
    settings: progress.settings,
    onUpdateSetting: (key, val) => {
      audio.unlock();
      audio.playUiClick();
      return updateSetting(key, val);
    },
    onResetProgress: () => {
      audio.playUiClick();
      const preservedSettings = { ...progress.settings };
      progress = {
        ...createInitialProgress(LEVELS.length),
        settings: preservedSettings
      };
      saveProgress(progress);
    },
    onBack: () => {
      audio.playUiClick();
      if (returnFromSettings === 'levels') navigateToLevels();
      else navigateToMenu();
    }
  });
}

function navigateToVictory() {
  teardownGameplay();
  currentScreen = 'victory';
  audio.playVictory();
  renderFinalVictoryScreen(root, {
    progress,
    onReplayAll: () => {
      audio.playUiClick();
      startLevelScreen(1);
    },
    onLevelSelect: () => {
      audio.playUiClick();
      navigateToLevels();
    },
    onMainMenu: () => {
      audio.playUiClick();
      navigateToMenu();
    }
  });
}

function startLevelScreen(levelId) {
  teardownGameplay();
  const level = getLevelById(levelId);
  if (!level) {
    navigateToMenu();
    return;
  }

  currentScreen = 'game';
  lastLevelResult = null;

  hudRefs = mountGameplayScreen(root, {
    level,
    soundEnabled: progress.settings.soundEnabled,
    onRotateDelta: (delta) => {
      audio.unlock();
      activeEngine?.rotateDelta(null, delta);
    },
    onCycleSelection: () => {
      audio.unlock();
      activeEngine?.cycleSelection(1);
    },
    onReset: () => {
      audio.unlock();
      clearOverlayModal(root);
      activeEngine?.resetLevel();
    },
    onPause: () => {
      audio.unlock();
      togglePauseOverlay();
    },
    onToggleSound: () => {
      audio.unlock();
      updateSetting('soundEnabled', !progress.settings.soundEnabled);
      audio.playUiClick();
      if (activeEngine) {
        updateGameplayHud(hudRefs, { engine: activeEngine, settings: progress.settings });
      }
    }
  });

  const renderer = new GameRenderer(hudRefs.canvas);

  activeEngine = new GameEngine({
    renderer,
    audio,
    getSettings: () => progress.settings,
    onStateChange: () => {
      if (!activeEngine || currentScreen !== 'game') return;
      updateGameplayHud(hudRefs, { engine: activeEngine, settings: progress.settings });
      if (activeEngine.status === 'timeout') {
        openRetryModal();
      }
    },
    onLevelSolved: (result) => {
      lastLevelResult = result;
      progress = recordLevelCompletion(
        progress,
        result.levelId,
        {
          score: result.totalScore,
          stars: result.stars,
          moves: result.moves,
          timeElapsed: result.timeElapsed
        },
        LEVELS.length
      );
      saveProgress(progress);
      openCompletionModal(result);
    }
  });

  activeInput = new InputController({
    canvas: hudRefs.canvas,
    getInteractiveObjects: () => activeEngine?.getInteractiveObjects() ?? [],
    getSelectedId: () => activeEngine?.selectedId ?? null,
    isGameplayActive: () =>
      currentScreen === 'game' &&
      activeEngine?.status === 'playing' &&
      !activeEngine?.paused,
    onSelect: (id) => {
      audio.unlock();
      activeEngine?.selectObject(id);
    },
    onHover: (id) => {
      if (activeEngine) {
        activeEngine.hoverId = id;
      }
    },
    onRotateTo: (id, angle) => {
      audio.unlock();
      activeEngine?.rotateTo(id, angle);
    },
    onRotateDelta: (id, delta) => {
      audio.unlock();
      activeEngine?.rotateDelta(id, delta);
    },
    onCycleSelection: (dir) => {
      audio.unlock();
      activeEngine?.cycleSelection(dir);
    },
    onReset: () => {
      audio.unlock();
      clearOverlayModal(root);
      activeEngine?.resetLevel();
    },
    onTogglePause: () => {
      if (currentScreen !== 'game' || !activeEngine) return;
      if (activeEngine.status === 'playing') {
        togglePauseOverlay();
      }
    },
    onAdvanceCompletion: () => {
      if (currentScreen !== 'game' || !activeEngine || activeEngine.status !== 'complete') {
        return false;
      }
      advanceFromCompletion();
      return true;
    }
  });

  activeEngine.startLevel(levelId);
}

function togglePauseOverlay() {
  if (!activeEngine || activeEngine.status !== 'playing') return;
  audio.playUiClick();

  if (activeEngine.paused) {
    clearOverlayModal(root);
    activeEngine.setPaused(false);
    return;
  }

  activeEngine.setPaused(true);
  const renderPause = () => {
    showPauseOverlay(root, {
      level: activeEngine.levelState,
      settings: progress.settings,
      onResume: () => {
        audio.playUiClick();
        clearOverlayModal(root);
        activeEngine?.setPaused(false);
      },
      onRestart: () => {
        clearOverlayModal(root);
        activeEngine?.resetLevel();
      },
      onToggleSound: () => {
        audio.playUiClick();
        updateSetting('soundEnabled', !progress.settings.soundEnabled);
        updateGameplayHud(hudRefs, { engine: activeEngine, settings: progress.settings });
        renderPause();
      },
      onToggleZen: () => {
        audio.playUiClick();
        updateSetting('zenMode', !progress.settings.zenMode);
        updateGameplayHud(hudRefs, { engine: activeEngine, settings: progress.settings });
        renderPause();
      },
      onLevelSelect: () => {
        audio.playUiClick();
        navigateToLevels();
      },
      onMainMenu: () => {
        audio.playUiClick();
        navigateToMenu();
      }
    });
  };
  renderPause();
}

function openRetryModal() {
  if (!activeEngine) return;
  showRetryOverlay(root, {
    level: activeEngine.levelState,
    onRetry: () => {
      clearOverlayModal(root);
      activeEngine?.resetLevel();
    },
    onRetryZen: () => {
      updateSetting('zenMode', true);
      clearOverlayModal(root);
      activeEngine?.resetLevel();
    },
    onLevelSelect: () => {
      audio.playUiClick();
      navigateToLevels();
    },
    onMainMenu: () => {
      audio.playUiClick();
      navigateToMenu();
    }
  });
}

function advanceFromCompletion() {
  if (!lastLevelResult) return;
  const nextId = lastLevelResult.levelId + 1;
  clearOverlayModal(root);
  if (nextId <= LEVELS.length) {
    startLevelScreen(nextId);
  } else {
    navigateToVictory();
  }
}

function openCompletionModal(result) {
  const level = getLevelById(result.levelId);
  const hasNextLevel = result.levelId < LEVELS.length;
  showCompletionOverlay(root, {
    level,
    result,
    hasNextLevel,
    onNext: () => {
      audio.playUiClick();
      advanceFromCompletion();
    },
    onReplay: () => {
      clearOverlayModal(root);
      activeEngine?.resetLevel();
    },
    onLevelSelect: () => {
      audio.playUiClick();
      navigateToLevels();
    }
  });
}

// Keyboard arrow navigation helper for menu buttons
window.addEventListener('keydown', (e) => {
  if (currentScreen === 'game') return;
  if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(e.key)) return;

  const buttons = [...root.querySelectorAll('button:not(:disabled)')];
  if (buttons.length === 0) return;

  const currentIdx = buttons.indexOf(document.activeElement);
  const dir = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
  const nextIdx = currentIdx < 0 ? 0 : (currentIdx + dir + buttons.length) % buttons.length;
  e.preventDefault();
  buttons[nextIdx].focus();
});

// Boot application
applySettingsSideEffects();
navigateToMenu();
