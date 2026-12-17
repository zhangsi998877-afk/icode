/*
 * Per-level editor drafts for the local ICode practice platform.
 *
 * How the production IDE stores a student program
 * ------------------------------------------------
 *   save : autoSaveCode() / autoSaveBlockly() write ONE browser slot
 *          localStorage['userAutoSaveCode'] = {gameId, levelId, mode, code}
 *          - text tracks  : code = editor.getValue()
 *          - blockly track: code = JSON.stringify(Blockly.serialization.workspaces.save(ws))
 *          The slot is written when the student presses RUN.
 *   load : toFront_importCode() reads that slot on EVERY level load and only
 *          accepts it when gameId AND levelId AND mode match the level that is
 *          being opened:
 *            t.gameId == state.gameId && t.levelId == currentLevelData().levelid
 *            && t.mode == state.chooseMode
 *          Because there is only one slot it can hold the code of the level
 *          that ran last and nothing else: open level 2 after running level 1
 *          and the editor is back to the default template - and the draft of
 *          level 1 is gone as well.
 *
 * What this bridge does
 * ----------------------
 * The host keeps one draft per account + track + mode + level
 * (/_local/codeDraft). This script is the browser half of that store:
 *   - getItem('userAutoSaveCode') answers with the draft of the level that is
 *     being opened right now, so the IDE own restore logic finds a matching
 *     {gameId, levelId, mode} triple and puts the student program back into
 *     the editor (or into the Blockly workspace).
 *   - setItem(...) (the IDE own autosave on RUN) is mirrored to the host.
 *   - removeItem(...) (the IDE reset-code button) clears the host copy of the
 *     current level.
 *   - every edit is mirrored to the host as well, so work that was not run yet
 *     survives a level switch, a browser restart or a different machine.
 *   - every level change is mirrored to the host as well, so the IDE reopens
 *     on the level the student was last working on.
 */
(function () {
  'use strict';

  var KEY = 'userAutoSaveCode';
  var params = new URLSearchParams(location.search);
  var urlGame = params.get('game') || '';
  var urlMode = params.get('mode');
  var userId = params.get('userId') || '';
  var userQuery = userId ? '&userId=' + encodeURIComponent(userId) : '';
  var userSuffix = userId ? '?userId=' + encodeURIComponent(userId) : '';

  var drafts = Object.create(null);     // 'game|mode|level' -> program text
  var baselines = Object.create(null);  // 'game|mode|level' -> text the IDE filled in
  var saveTimer = null;
  var hookedEditor = null;
  var hookedWorkspace = null;
  var workspaceSince = 0;
  var lastLevelKey = '';

  // ---- runtime context -------------------------------------------------

  // The bundle keeps its state in a Vuex store mounted on #app. Reading it is
  // the same source the IDE compares against; the URL is the fallback.
  function vstate() {
    try {
      var el = document.getElementById('app');
      var vm = el && el.__vue__;
      if (vm && vm.$store && vm.$store.state) return vm.$store.state;
    } catch (e) { /* not mounted yet */ }
    return null;
  }

  function currentGame() {
    var s = vstate();
    if (s && s.gameId != null && s.gameId !== '') return String(s.gameId);
    return urlGame ? String(urlGame) : '';
  }

  function currentMode() {
    var s = vstate();
    if (s && s.chooseMode != null && s.chooseMode !== '') return String(s.chooseMode);
    return urlMode == null ? '' : String(urlMode);
  }

  function currentLevel() {
    try {
      var d = window.bridge && window.bridge.getCurrentLevelData && window.bridge.getCurrentLevelData();
      if (d && d.levelid != null) {
        var n = Number(d.levelid);
        if (isFinite(n) && n > 0) return n;
      }
    } catch (e) { /* level not loaded yet */ }
    return 0;
  }

  function keyOf(game, mode, level) {
    return game + '|' + mode + '|' + level;
  }

  // ---- host store ------------------------------------------------------

  function call(method, url, body) {
    try {
      var x = new XMLHttpRequest();
      x.open(method, url, false);
      if (body != null) x.setRequestHeader('content-type', 'application/json');
      x.send(body == null ? null : body);
      return x;
    } catch (e) { return null; }
  }

  function fetchDraft(game, mode, level) {
    var x = call('GET', '/_local/codeDraft?gameId=' + encodeURIComponent(game) +
      '&mode=' + encodeURIComponent(mode) + '&levelId=' + encodeURIComponent(level) + userQuery);
    if (!x || x.status !== 200) return null;
    try {
      var body = JSON.parse(x.responseText || '{}');
      var rec = body && body.data;
      if (rec && typeof rec.code === 'string' && rec.code.length) return rec.code;
    } catch (e) { /* malformed reply - fall back to the browser slot */ }
    return null;
  }

  function saveDraft(game, mode, level, code) {
    drafts[keyOf(game, mode, level)] = code;
    call('POST', '/_local/codeDraftSave' + userSuffix, JSON.stringify({
      gameId: Number(game) || 0,
      mode: String(mode),
      levelId: Number(level) || 1,
      code: String(code)
    }));
  }

  function clearDraft(game, mode, level) {
    delete drafts[keyOf(game, mode, level)];
    call('POST', '/_local/codeDraftClear?gameId=' + encodeURIComponent(game) +
      '&mode=' + encodeURIComponent(mode) + '&levelId=' + encodeURIComponent(level) + userQuery, '{}');
  }

  // ---- the IDE own slot -----------------------------------------------

  var nativeGet = Storage.prototype.getItem;
  var nativeSet = Storage.prototype.setItem;
  var nativeRemove = Storage.prototype.removeItem;

  // Hand the IDE the draft of the level it is opening. The IDE compares
  // {gameId, levelId, mode} itself and falls back to the default template when
  // nothing matches, so an unknown level simply keeps the default code.
  Storage.prototype.getItem = function (key) {
    if (key === KEY && this === window.localStorage) {
      var game = currentGame();
      var mode = currentMode();
      var level = currentLevel();
      if (game && level) {
        var k = keyOf(game, mode, level);
        var code = drafts[k];
        if (code == null) {
          code = fetchDraft(game, mode, level);
          if (code != null) drafts[k] = code;
        }
        if (code != null) {
          return JSON.stringify({ gameId: game, levelId: level, mode: mode, code: code });
        }
      }
    }
    return nativeGet.apply(this, arguments);
  };

  // The bundle writes the slot itself on every RUN - mirror it to the host.
  Storage.prototype.setItem = function (key, value) {
    if (key === KEY && this === window.localStorage) {
      try {
        var o = JSON.parse(value);
        if (o && o.code != null) {
          var game = (o.gameId != null && o.gameId !== '') ? String(o.gameId) : currentGame();
          var mode = (o.mode != null && o.mode !== '') ? String(o.mode) : currentMode();
          var level = Number(o.levelId) || currentLevel();
          if (game && level) saveDraft(game, mode, level, String(o.code));
        }
      } catch (e) { /* not our payload */ }
    }
    return nativeSet.apply(this, arguments);
  };

  // The bundle clears the slot when the student resets the level code.
  Storage.prototype.removeItem = function (key) {
    if (key === KEY && this === window.localStorage) {
      var game = currentGame();
      var mode = currentMode();
      var level = currentLevel();
      if (game && level) clearDraft(game, mode, level);
    }
    return nativeRemove.apply(this, arguments);
  };

  // ---- keep work that was not run yet ----------------------------------

  function scheduleSave(code, game, mode, level) {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveTimer = null;
      try { saveDraft(game, mode, level, code); } catch (e) { /* offline */ }
    }, 1200);
  }

  // The text editor: remember what the IDE filled in, so only the student own
  // edits are stored. Anything the IDE writes into the editor (the level
  // template, a restored draft, the reset button) is not a new draft.
  function hookEditor() {
    var ed = window.editor;
    if (!ed || ed === hookedEditor) return;
    hookedEditor = ed;
    try {
      var nativeSetValue = ed.setValue;
      ed.setValue = function (value) {
        try {
          var game = currentGame();
          var mode = currentMode();
          var level = currentLevel();
          if (game && level) {
            baselines[keyOf(game, mode, level)] = String(value == null ? '' : value);
          }
        } catch (e) { /* ignore */ }
        return nativeSetValue.apply(this, arguments);
      };
      if (typeof ed.on === 'function') {
        ed.on('change', function () {
          try {
            if (currentMode() === '0') return;      // blockly track: own path below
            var text = ed.getValue();
            var game = currentGame();
            var mode = currentMode();
            var level = currentLevel();
            if (!game || !level) return;
            var k = keyOf(game, mode, level);
            if (baselines[k] === text) return;        // the IDE filled the editor
            baselines[k] = text;
            scheduleSave(text, game, mode, level);
          } catch (e) { /* ignore */ }
        });
      }
    } catch (e) { /* ignore */ }
  }

  // The blockly workspace is rebuilt for every level, so the listener has to
  // follow the workspace object. A fresh workspace gets a short grace period:
  // while the level default blocks are being assembled the workspace is
  // incomplete, and storing that would bring back a level with missing blocks.
  function hookWorkspace() {
    var s = vstate();
    var ws = s && s.Workspace;
    if (!ws || ws === hookedWorkspace) return;
    hookedWorkspace = ws;
    workspaceSince = Date.now();
    try {
      if (typeof ws.addChangeListener === 'function') {
        ws.addChangeListener(function () {
          try {
            if (Date.now() - workspaceSince < 2500) return;
            if (currentMode() !== '0') return;
            var game = currentGame();
            var mode = currentMode();
            var level = currentLevel();
            if (!game || !level) return;
            if (!window.Blockly || !window.Blockly.serialization) return;
            if (typeof ws.getTopBlocks === 'function' && ws.getTopBlocks(false).length === 0) return;
            var code = JSON.stringify(window.Blockly.serialization.workspaces.save(ws));
            drafts[keyOf(game, mode, level)] = code;
            scheduleSave(code, game, mode, level);
          } catch (e) { /* ignore */ }
        });
      }
    } catch (e) { /* ignore */ }
  }

  setInterval(function () {
    hookEditor();
    hookWorkspace();
    watchLevel();
  }, 400);

  // ---- remember which level the student is on ----------------------------

  // The IDE has its own level map; clicking a chip changes the level inside the
  // running game without reloading the page, and nothing told the host about
  // it. The host therefore still believed the student was on the level of the
  // last win, and after a restart the IDE reopened there instead of where the
  // student actually left off.
  //
  // The first observation is only the baseline: at that moment the IDE is
  // still restoring the level the host already knows about, and posting it
  // back would be a no-op at best and a race at worst.
  function watchLevel() {
    var game = currentGame();
    var level = currentLevel();
    if (!game || !level) return;
    var k = keyOf(game, currentMode(), level);
    if (!lastLevelKey) { lastLevelKey = k; return; }
    if (k === lastLevelKey) return;
    lastLevelKey = k;
    try {
      call('POST', '/_local/level?gameId=' + encodeURIComponent(game) +
        '&level=' + encodeURIComponent(level) + userQuery, '{}');
    } catch (e) { /* offline: the level will be stored on the next win */ }
  }

  // Small surface for the verification tools.
  window.__icodeDrafts = {
    drafts: drafts,
    context: function () {
      return { game: currentGame(), mode: currentMode(), level: currentLevel() };
    },
    fetch: fetchDraft
  };
})();
