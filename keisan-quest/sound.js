/* けいさんクエスト ── 音（ひらいた ときは いつも オフ。ボタンで オンに した ときだけ 鳴る）
   音楽：assets/audio/ の mp3 ／ 効果音：lib/plinkfx.js（その場で 音を つくる） */
(function (root) {
    'use strict';
    const P = root.PlinkFX;
    const on = { bgm: false, sfx: false };
    /* くりかえしの 長さ（びょう）。mp3 の 前後の すきまを とばす ため */
    const LOOP = { 'bgm-run': 41.142880, 'bgm-menu': 21.333356, 'bgm-dark': 56.1039, 'bgm-boss': 71.72415 };
    const buffers = {}, wait = {};
    let gain = null, cur = null, want = null;

    function ctx() { return P.context(); }
    function load(name) {
        return wait[name] || (wait[name] = fetch(`assets/audio/${name}.mp3`)
            .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
            .then(b => new Promise((ok, ng) => ctx().decodeAudioData(b, ok, ng)))
            .then(b => (buffers[name] = b))
            .catch(e => { delete wait[name]; throw e; }));
    }
    function stopBgm(fade) {
        if (!cur) return;
        const c = cur; cur = null;
        const t = ctx().currentTime;
        c.g.gain.setTargetAtTime(0, t, (fade || 0.3) / 3);
        c.src.stop(t + (fade || 0.3) + 0.1);
    }
    function playBuffer(name, vol) {
        const c = ctx(), src = c.createBufferSource(), g = c.createGain(), b = buffers[name];
        src.buffer = b; g.gain.value = vol;
        if (LOOP[name]) {
            const extra = b.duration - LOOP[name];
            src.loop = true;
            src.loopStart = extra > 0.03 ? 0.025 : 0;
            src.loopEnd = Math.min(b.duration, src.loopStart + LOOP[name]);
        }
        src.connect(g); g.connect(c.destination);
        src.start(0, src.loop ? src.loopStart : 0);
        return { src, g, name };
    }
    /** 音楽を かえる（オフの ときは おぼえて おくだけ） */
    function bgm(name) {
        want = name;
        if (!on.bgm || !name) { stopBgm(); return; }
        if (cur && cur.name === name) return;
        stopBgm();
        load(name).then(() => {
            if (want === name && on.bgm && !cur) cur = playBuffer(name, name === 'bgm-menu' ? 0.2 : 0.16);
        }).catch(() => { /* 音が なくても あそべる */ });
    }
    /** みじかい 曲（クリア・おしまい・宝箱）。音楽が オンの とき */
    function jingle(name) {
        if (!on.bgm) return;
        load(name).then(() => { if (on.bgm) playBuffer(name, 0.4); }).catch(() => {});
    }
    function sfx(name, o) { if (on.sfx) P.play(P.sounds[name], o); }
    function set(kind, v) {
        on[kind] = v;
        if (v) {
            P.unlockAudio();
            const c = ctx();
            if (c.state !== 'running') c.resume();
            if (kind === 'sfx') { P.preload(Object.values(P.sounds), 1); sfx('toggleOn'); }
            else { bgm(want); ['victory', 'game_over', 'treasure', 'bgm-run', 'bgm-boss'].forEach(n => load(n).catch(() => {})); }
        } else if (kind === 'bgm') stopBgm(0.1);
        else P.stopAll();
    }
    /** ほかの タブに うつった ときは 止める */
    document.addEventListener('visibilitychange', () => {
        if (!on.bgm && !on.sfx) return;
        if (document.hidden) ctx().suspend(); else ctx().resume();
    });
    root.KeisanQuestSound = { on, set, bgm, jingle, sfx, get playing() { return cur && cur.name; } };
})(window);
