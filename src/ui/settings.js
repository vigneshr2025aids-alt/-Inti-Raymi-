export function renderSettingsScreen(root, { settings, onUpdateSetting, onResetProgress, onBack }) {
  let confirmReset = false;

  const render = () => {
    root.innerHTML = `
      <section class="page-screen anim-fade-in">
        <div class="panel-card" style="display:flex;flex-direction:column;gap:18px;">
          <div class="screen-header">
            <h2>Sanctuary Settings</h2>
            <button type="button" class="btn btn-ghost" data-action="back">Back</button>
          </div>

          <div class="settings-list">
            <div class="setting-row">
              <div class="setting-info">
                <h3>Sound Effects</h3>
                <p>Procedural crystal chimes, mirror clicks, and altar ignition audio.</p>
              </div>
              <button type="button" class="toggle-switch ${settings.soundEnabled ? 'is-on' : ''}" data-toggle="soundEnabled">
                ${settings.soundEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <h3>Ambient Sanctuary Drone</h3>
                <p>Gentle procedural Andean harmonic pad behind menus and chambers.</p>
              </div>
              <button type="button" class="toggle-switch ${settings.musicEnabled ? 'is-on' : ''}" data-toggle="musicEnabled">
                ${settings.musicEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <h3>Relaxed / Zen Mode</h3>
                <p>Disable the Solstice countdown clock and solve puzzles at your own pace.</p>
              </div>
              <button type="button" class="toggle-switch ${settings.zenMode ? 'is-on' : ''}" data-toggle="zenMode">
                ${settings.zenMode ? 'ON' : 'OFF'}
              </button>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <h3>Motion Reduction</h3>
                <p>Minimizes ambient particle drift, pulse animations, and transition effects.</p>
              </div>
              <button type="button" class="toggle-switch ${settings.reducedMotion ? 'is-on' : ''}" data-toggle="reducedMotion">
                ${settings.reducedMotion ? 'ON' : 'OFF'}
              </button>
            </div>

            <div class="setting-row">
              <div class="setting-info">
                <h3>Saved Sanctuary Progress</h3>
                <p>Clear unlocked chambers and local best scores stored in this browser.</p>
              </div>
              <div class="confirm-bar">
                ${
                  confirmReset
                    ? `
                      <button type="button" class="btn btn-danger btn-sm" data-action="confirm-reset">Confirm Reset</button>
                      <button type="button" class="btn btn-ghost btn-sm" data-action="cancel-reset">Cancel</button>
                    `
                    : `<button type="button" class="btn btn-danger btn-sm" data-action="ask-reset">Reset Progress</button>`
                }
              </div>
            </div>
          </div>
        </div>
      </section>
    `;

    root.querySelector('[data-action="back"]')?.addEventListener('click', onBack);

    root.querySelectorAll('[data-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.toggle;
        settings = onUpdateSetting(key, !settings[key]);
        render();
      });
    });

    root.querySelector('[data-action="ask-reset"]')?.addEventListener('click', () => {
      confirmReset = true;
      render();
    });

    root.querySelector('[data-action="cancel-reset"]')?.addEventListener('click', () => {
      confirmReset = false;
      render();
    });

    root.querySelector('[data-action="confirm-reset"]')?.addEventListener('click', () => {
      confirmReset = false;
      onResetProgress();
      render();
    });
  };

  render();
}
