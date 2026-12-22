/* けいさんクエスト ── 3D の せかい（Three.js）
   石の 道・こたえの パネル・仲間・宝箱・まわりの けしき・力の 演出を つくって うごかします。
   ゲームの きまり（正解・ハート・仲間の 力）は main.js が きめます。ここは「見せる」だけ。
   キャラクターや 木・道・宝箱は KayKit の 素材（assets/models/）。
   おもく しない くふう：かげは 計算しない・同じ ものは InstancedMesh で まとめて かく・
   パネルの 字は さいしょに 1まいだけ つくった 字の 絵を 組みあわせる。 */
(function (root) {
    'use strict';
    const T = root.THREE;
    const LANE_X = 2;                /* 左右の パネルの まん中（道の タイルは 4 はば） */
    const TILE = 4, ROWS = 40, NEAR_Z = 20;
    const GATE_COUNT = 3;
    const FONT = '"M PLUS Rounded 1c", "Hiragino Maru Gothic ProN", "Hiragino Sans", "Noto Sans JP", sans-serif';
    const PANEL_W = 3.75, PANEL_H = 2.5, PANEL_Y = 1.35;
    const GET = ['getX', 'getY', 'getZ'];
    const rnd = (a, b) => a + Math.random() * (b - a);

    const MODEL_FILES = ['knight', 'mage', 'rogue_hooded', 'barbarian', 'anims', 'floor_tile_large', 'barrier_column',
        'chest', 'chest_gold', 'coin_stack_large', 'arrow', 'building_castle_blue', 'mountain_A_grass',
        'tree_single_A', 'tree_single_B', 'trees_A_medium', 'rock_single_A'];
    const CHAR_FILE = { knight: 'knight', mage: 'mage', archer: 'rogue_hooded', bear: 'barbarian' };
    /* レベルごとに もつ もの（モデルに さいしょから 入って いる 部品） */
    const GEAR = {
        knight: [['1H_Sword', 'Round_Shield'], ['1H_Sword', 'Badge_Shield'], ['2H_Sword']],
        mage: [['1H_Wand'], ['2H_Staff'], ['2H_Staff', 'Spellbook_open']],
        archer: [['1H_Crossbow'], ['2H_Crossbow'], ['2H_Crossbow', 'Knife_Offhand']],
        bear: [['1H_Axe'], ['1H_Axe', 'Barbarian_Round_Shield'], ['2H_Axe']],
    };
    const SKILL_ANIM = { knight: '1H_Melee_Attack_Slice_Diagonal', mage: 'Spellcast_Shoot', archer: '2H_Ranged_Shoot', bear: 'Block_Hit' };

    /** モデルを ぜんぶ 読みこむ */
    async function loadModels(onProgress) {
        const loader = new root.GLTFLoader();
        const out = {};
        let done = 0;
        await Promise.all(MODEL_FILES.map(async f => {
            out[f] = await loader.loadAsync(`assets/models/${f}.glb`);
            onProgress(++done / MODEL_FILES.length);
        }));
        return out;
    }

    /* ---------- 字の 絵 ---------- */
    const GLYPHS = '0123456789+-×()';
    const CELL = 128, COLS = 8;
    const atlas = document.createElement('canvas');
    atlas.width = CELL * COLS; atlas.height = CELL * 2;
    const glyphW = {};
    function drawAtlas() {
        const g = atlas.getContext('2d');
        g.clearRect(0, 0, atlas.width, atlas.height);
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `800 112px ${FONT}`;
        [...GLYPHS].forEach((ch, i) => {
            const shown = ch === '-' ? '−' : ch;
            g.fillText(shown, (i % COLS) * CELL + CELL / 2, Math.floor(i / COLS) * CELL + CELL / 2 + 8);
            glyphW[ch] = Math.min(1, (g.measureText(shown).width + 4) / CELL);
        });
    }

    function createWorld(canvas, models, opts) {
        const dpr = root.devicePixelRatio || 1;
        const renderer = new T.WebGLRenderer({ canvas, antialias: dpr < 1.5, powerPreference: 'high-performance', stencil: false });
        const scene = new T.Scene();
        const SKY = 0xa9defc;
        scene.background = new T.Color(SKY);
        scene.fog = new T.Fog(SKY, 70, 150);
        const camera = new T.PerspectiveCamera(50, 1, 0.5, 260);
        scene.add(new T.HemisphereLight(0xffffff, 0xb9c8a0, 2.3));
        const sun = new T.DirectionalLight(0xfff4dd, 2.0);
        sun.position.set(5, 10, 7);
        scene.add(sun);

        /* 材質は かるい Lambert に。おなじ 絵の 材質は 1つに まとめる */
        const matCache = new Map();
        function light(m) {
            const key = (m.map ? m.map.source.uuid : '') + m.color.getHex();
            if (!matCache.has(key)) matCache.set(key, new T.MeshLambertMaterial({ map: m.map, color: m.color }));
            return matCache.get(key);
        }
        for (const k in models) models[k].scene.traverse(o => { if (o.isMesh) o.material = light(o.material); });

        /** 動かない モデルを 1つの 形に（ちぢめた 数を ふつうの 小数に もどして から 大きさを かける） */
        function bake(name, scale) {
            let mesh = null;
            const sc = models[name].scene;
            sc.updateMatrixWorld(true);
            sc.traverse(o => { if (o.isMesh && !mesh) mesh = o; });
            const g = new T.BufferGeometry();
            for (const k of ['position', 'normal', 'uv']) {
                const a = mesh.geometry.attributes[k];
                if (!a) continue;
                const n = a.itemSize, arr = new Float32Array(a.count * n);
                for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) arr[i * n + j] = a[GET[j]](i);
                g.setAttribute(k, new T.BufferAttribute(arr, n));
            }
            g.setIndex(mesh.geometry.index);
            g.applyMatrix4(mesh.matrixWorld);
            if (scale) g.scale(scale, scale, scale);
            return { geometry: g, material: mesh.material };
        }
        const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), EU = new T.Euler();
        function put(inst, i, x, y, z, ry, s) {
            Q.setFromEuler(EU.set(0, ry || 0, 0)); V.set(x, y, z); S.setScalar(s === undefined ? 1 : s);
            M.compose(V, Q, S); inst.setMatrixAt(i, M);
        }

        /* ---------- じめん・道・らんかん ---------- */
        const ground = new T.Mesh(new T.PlaneGeometry(500, 400), new T.MeshLambertMaterial({ color: 0x7fc95a }));
        ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.12, -120);
        scene.add(ground);
        const roadGroup = new T.Group();          /* 1まい ぶん ずらすだけで 走って 見える */
        scene.add(roadGroup);
        const tileB = bake('floor_tile_large');
        const tiles = new T.InstancedMesh(tileB.geometry, tileB.material, ROWS * 2);
        const railB = bake('barrier_column');
        const rails = new T.InstancedMesh(railB.geometry, railB.material, ROWS * 2);
        for (let r = 0; r < ROWS; r++) {
            const z = NEAR_Z - r * TILE;
            put(tiles, r * 2, -LANE_X, -0.05, z); put(tiles, r * 2 + 1, LANE_X, -0.05, z);
            put(rails, r * 2, -4.25, -0.05, z, Math.PI / 2); put(rails, r * 2 + 1, 4.25, -0.05, z, Math.PI / 2);
        }
        tiles.frustumCulled = rails.frustumCulled = false;
        roadGroup.add(tiles, rails);

        /* ---------- けしき（手前に ぬけたら おくへ） ---------- */
        const SPAN = 160;
        const scenery = [];
        function addScenery(name, scale, n, near, spread, lite) {
            const b = bake(name, scale);
            const inst = new T.InstancedMesh(b.geometry, b.material, n);
            inst.frustumCulled = false;
            const list = [];
            for (let i = 0; i < n; i++) {
                list.push({
                    x: (i % 2 ? 1 : -1) * (near + Math.random() * spread), z: NEAR_Z - (i + Math.random()) * SPAN / n,
                    r: rnd(0, 6.28), s: rnd(0.8, 1.25),
                });
            }
            scene.add(inst);
            scenery.push({ inst, list, full: n, lite });
        }
        addScenery('tree_single_A', 4, 26, 6.6, 16, 14);
        addScenery('tree_single_B', 4, 22, 6.8, 16, 12);
        addScenery('trees_A_medium', 4.5, 16, 14, 26, 8);
        addScenery('rock_single_A', 5, 24, 5.6, 10, 8);
        function moveScenery(dz) {
            for (const s of scenery) {
                s.list.forEach((o, i) => {
                    o.z += dz;
                    if (o.z > NEAR_Z) o.z -= SPAN;
                    put(s.inst, i, o.x, -0.1, o.z, o.r, o.s);
                });
                s.inst.instanceMatrix.needsUpdate = true;
            }
        }
        /* とおくの お城と 山（うごかない） */
        {
            const c = bake('building_castle_blue', 9);
            const m = new T.Mesh(c.geometry, c.material);
            m.position.set(0, 0, -118); scene.add(m);
            const h = bake('mountain_A_grass', 22);
            for (const [x, z, s] of [[-42, -125, 1], [44, -128, 1.2], [-82, -118, 1.3], [86, -122, 1]]) {
                const k = new T.Mesh(h.geometry, h.material);
                k.position.set(x, -0.5, z); k.scale.setScalar(s); scene.add(k);
            }
        }

        /* ---------- 仲間 ---------- */
        const clips = {};
        for (const c of models.anims.animations) clips[c.name] = c;
        const blob = (() => {
            const c = document.createElement('canvas'); c.width = c.height = 64;
            const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
            gr.addColorStop(0, 'rgba(0,0,0,.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
            return new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false });
        })();
        const actors = {};
        for (const id in CHAR_FILE) {
            const group = new T.Group(), model = models[CHAR_FILE[id]].scene;
            group.add(model);
            model.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
            const shadow = new T.Mesh(new T.PlaneGeometry(2, 2), blob);
            shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.04;
            group.add(shadow);
            scene.add(group);
            const mixer = new T.AnimationMixer(model);
            const act = {};
            for (const n in clips) act[n] = mixer.clipAction(clips[n]);
            const a = { id, group, model, mixer, act, loop: null, once: 0, x: 0, z: 0, slotX: 0, slotZ: 0, state: 'off', turn: 0 };
            actors[id] = a;
            setGear(id, 1);
        }
        function setGear(id, lv) {
            const all = new Set(GEAR[id].flat()), on = new Set(GEAR[id][lv - 1]);
            actors[id].model.traverse(o => { if (all.has(o.name)) o.visible = on.has(o.name); });
        }
        function setLoop(a, name) {
            if (a.loop === name) return;
            const next = a.act[name];
            next.reset().setLoop(T.LoopRepeat).setEffectiveWeight(1).fadeIn(0.15).play();
            if (a.loop) a.act[a.loop].fadeOut(0.15);
            a.loop = name;
        }
        /** 1回だけの うごき（おわったら もとの うごきに もどる） */
        function playOnce(id, name, speed) {
            const a = actors[id], x = a.act[name];
            if (a.onceAct && a.onceAct !== x) a.onceAct.stop();
            x.reset().setLoop(T.LoopOnce, 1); x.clampWhenFinished = true;
            x.setEffectiveTimeScale(speed || 1).setEffectiveWeight(1).fadeIn(0.08).play();
            if (a.loop) a.act[a.loop].setEffectiveWeight(0.0001);
            a.onceAct = x; a.once = x.getClip().duration / (speed || 1) - 0.1;
        }
        function updateActors(dt) {
            for (const id in actors) {
                const a = actors[id];
                a.group.visible = a.state !== 'off';
                if (a.state === 'off') continue;
                if (a.once > 0) {
                    a.once -= dt;
                    if (a.once <= 0) {
                        a.onceAct.fadeOut(0.12); a.onceAct = null;
                        if (a.loop) a.act[a.loop].stopFading().setEffectiveWeight(1);
                    }
                }
                a.mixer.update(dt);
                a.group.position.set(a.x, 0, a.z);
                let d = (a.turn - a.group.rotation.y) % (Math.PI * 2);
                if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
                a.group.rotation.y += d * Math.min(1, dt * 10);
            }
        }

        /* ---------- こたえの パネル ---------- */
        drawAtlas();
        const atlasTex = new T.CanvasTexture(atlas);
        atlasTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        const ink = new T.MeshBasicMaterial({ map: atlasTex, color: 0xffffff, transparent: true, depthWrite: false, fog: false });
        /* 上に いくほど うすく なる オレンジ（動画と おなじ 感じ） */
        const fadeTex = (() => {
            const c = document.createElement('canvas'); c.width = 4; c.height = 64;
            const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64);
            gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.35, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
            g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
            return new T.CanvasTexture(c);
        })();
        const COLOR = { normal: 0xf2641c, gold: 0xd99a00, review: 0x2f7fe0, good: 0xf55bb5, bad: 0x6c7385 };
        const panelGeo = new T.PlaneGeometry(PANEL_W, PANEL_H);
        const ringGeo = new T.RingGeometry(0.98, 1.16, 48);
        const ringMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
        function setGlyph(m, ch, h) {
            const i = GLYPHS.indexOf(ch), w = glyphW[ch] || 0.6, row = Math.floor(i / COLS);
            const c = (i % COLS) + 0.5, u0 = (c - w / 2) / COLS, u1 = (c + w / 2) / COLS, v1 = 1 - row / 2, v0 = v1 - 0.5;
            const uv = m.geometry.attributes.uv;
            uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0);
            uv.needsUpdate = true;
            m.scale.set(h * w, h, 1);
        }
        function layoutText(p, text) {
            let units = 0;
            for (const ch of text) units += glyphW[ch] || 0.6;
            const h = Math.min(1.5, (PANEL_W - 0.3) / units);
            let x = -units * h / 2;
            p.glyphs.forEach((m, i) => {
                m.visible = i < text.length;
                if (!m.visible) return;
                setGlyph(m, text[i], h);
                const w = (glyphW[text[i]] || 0.6) * h;
                m.position.set(x + w / 2, 0, 0.03);
                x += w;
            });
        }
        const gates = [];
        for (let i = 0; i < GATE_COUNT; i++) {
            const group = new T.Group(); group.visible = false; scene.add(group);
            const panels = [0, 1].map(k => {
                const g = new T.Group();
                g.position.set(k ? LANE_X : -LANE_X, PANEL_Y, 0);
                const mat = new T.MeshBasicMaterial({ map: fadeTex, transparent: true, color: COLOR.normal, fog: false });
                const face = new T.Mesh(panelGeo, mat);
                const ring = new T.Mesh(ringGeo, ringMat); ring.position.z = 0.04; ring.visible = false;
                g.add(face, ring);
                const glyphs = [];
                for (let n = 0; n < 11; n++) { const m = new T.Mesh(new T.PlaneGeometry(1, 1), ink); glyphs.push(m); g.add(m); }
                group.add(g);
                return { group: g, mat, ring, glyphs };
            });
            gates.push({ group, panels, z: -999, q: null, active: false, resolved: true });
        }
        function assignGate(g, q, z) {
            Object.assign(g, { q, z, active: true, resolved: false, broken: [false, false], acted: false, hinted: false, power: undefined });
            g.group.visible = true; g.group.position.z = z;
            g.panels.forEach((p, k) => {
                p.group.visible = true; p.ring.visible = false; p.mat.opacity = 1;
                p.mat.color.setHex(q.review ? COLOR.review : q.tier === 'hard' ? COLOR.gold : COLOR.normal);
                layoutText(p, q.options[k]);
            });
        }
        /** けっかを 見せる：正しい ほうは ピンク＋○、まちがいは はい色 */
        function markGate(g) {
            g.panels.forEach((p, k) => {
                const good = k === g.q.correct;
                p.mat.color.setHex(good ? COLOR.good : COLOR.bad);
                p.mat.opacity = good ? 0.75 : 0.55;
                p.ring.visible = good; p.ring.scale.set(1.35, 0.98, 1);
            });
        }
        function breakPanel(g, k) {
            if (g.broken[k]) return;
            g.broken[k] = true;
            g.panels[k].group.visible = false;
            burst(k ? LANE_X : -LANE_X, PANEL_Y, g.z, lite ? 16 : 30, [g.panels[k].mat.color.getHex(), 0xffffff, 0xffc27a], 1.1);
        }
        function hideGate(g) { g.active = false; g.resolved = true; g.group.visible = false; }

        /* ---------- かけら ---------- */
        const BITS = 200;
        const bits = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshLambertMaterial({ color: 0xffffff }), BITS);
        bits.frustumCulled = false; scene.add(bits);
        const bit = [], tint = new T.Color();
        for (let i = 0; i < BITS; i++) { bit.push({ life: 0 }); M.makeScale(0, 0, 0); bits.setMatrixAt(i, M); bits.setColorAt(i, tint); }
        let bitNext = 0, bitsAlive = 0;
        function burst(x, y, z, n, colors, power) {
            for (let i = 0; i < n; i++) {
                const b = bit[bitNext];
                if (b.life <= 0) bitsAlive++;
                Object.assign(b, {
                    life: rnd(0.7, 1.4), x: x + rnd(-1.5, 1.5), y: y + rnd(-0.9, 0.9), z, vx: rnd(-4, 4) * power,
                    vy: rnd(2, 8) * power, vz: rnd(-4, 4), s: rnd(0.12, 0.34), r: rnd(0, 6), vr: rnd(-9, 9),
                });
                bits.setColorAt(bitNext, tint.setHex(colors[(Math.random() * colors.length) | 0]));
                bitNext = (bitNext + 1) % BITS;
            }
            bits.instanceColor.needsUpdate = true;
        }
        function updateBits(dt, dz) {
            if (!bitsAlive) return;
            bit.forEach((b, i) => {
                if (b.life <= 0) return;
                b.life -= dt;
                if (b.life <= 0) { bitsAlive--; M.makeScale(0, 0, 0); bits.setMatrixAt(i, M); return; }
                b.vy -= 20 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt + dz; b.r += b.vr * dt;
                if (b.y < 0.1) { b.y = 0.1; b.vy *= -0.4; }
                Q.setFromEuler(EU.set(b.r, b.r * 0.7, 0)); V.set(b.x, b.y, b.z); S.setScalar(b.s * Math.min(1, b.life * 3));
                M.compose(V, Q, S); bits.setMatrixAt(i, M);
            });
            bits.instanceMatrix.needsUpdate = true;
        }

        /* ---------- 魔法の たま・矢・剣の ひかり ---------- */
        const shots = [];
        const ballMat = new T.MeshBasicMaterial({ color: 0xc58bff, fog: false });
        const orb = new T.Mesh(new T.IcosahedronGeometry(0.42, 1), ballMat);
        const halo = new T.Mesh(new T.IcosahedronGeometry(0.75, 1), new T.MeshBasicMaterial({ color: 0xe9d2ff, transparent: true, opacity: 0.4, depthWrite: false }));
        orb.add(halo); orb.visible = false; scene.add(orb);
        const arrowB = bake('arrow', 1.9);
        const arrow = new T.Mesh(arrowB.geometry, arrowB.material);
        arrow.visible = false; scene.add(arrow);
        /** とばす（sec びょうで ゲート g の k の パネルへ。k＝-1 は まん中） */
        function shoot(kind, from, g, k, sec, onHit) {
            const mesh = kind === 'mage' ? orb : arrow, a = actors[from];
            mesh.visible = true;
            shots.push({ mesh, g, sec, t: 0, onHit, x0: a.x, z0: a.z - 0.8, x1: k < 0 ? 0 : k ? LANE_X : -LANE_X });
        }
        function updateShots(dt) {
            for (let i = shots.length - 1; i >= 0; i--) {
                const s = shots[i];
                s.t += dt;
                const k = Math.min(1, s.t / s.sec);
                s.mesh.position.set(s.x0 + (s.x1 - s.x0) * k, 1.4 + Math.sin(k * Math.PI) * 0.8, s.z0 + (s.g.z - s.z0) * k);
                if (s.mesh === arrow) arrow.rotation.y = Math.atan2(-(s.x1 - s.x0), -(s.g.z - s.z0)) + arrowTurn;
                else orb.rotation.y += dt * 9;
                if (k >= 1) { s.mesh.visible = false; shots.splice(i, 1); s.onHit(); }
            }
        }
        arrowB.geometry.computeBoundingBox();
        const ab = arrowB.geometry.boundingBox;
        const arrowTurn = ab.max.x - ab.min.x > ab.max.z - ab.min.z ? Math.PI / 2 : 0;
        const slash = new T.Mesh(new T.RingGeometry(1.3, 1.75, 32, 1, 0.3, 2.4),
            new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, fog: false }));
        slash.visible = false; scene.add(slash);
        let slashT = 0;
        function showSlash() { slashT = 0.35; slash.visible = true; slash.position.set(party.x, 1.4, -1.3); }
        const guard = new T.Mesh(new T.IcosahedronGeometry(2.4, 2),
            new T.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0, depthWrite: false }));
        guard.visible = false; scene.add(guard);
        let guardT = 0;
        function showGuard() { guardT = 0.9; guard.visible = true; }

        /* ---------- 宝箱 ---------- */
        function makeChest(name, scale) {
            const group = new T.Group(), model = models[name].scene;
            model.scale.setScalar(scale); group.add(model); group.visible = false; scene.add(group);
            let lid = null;
            model.traverse(o => { if (/lid/.test(o.name)) lid = o; });
            return { group, lid, z: 0, open: 0, opening: false, active: false };
        }
        const chest = makeChest('chest', 1.15), gold = makeChest('chest_gold', 2.1);
        const coinB = bake('coin_stack_large', 1.4);
        for (const [x, z, s] of [[-2.7, 0.2, 1], [2.7, 0.2, 1], [-2.1, -1.8, 1.2], [2.1, -1.8, 1.2]]) {
            const m = new T.Mesh(coinB.geometry, coinB.material); m.position.set(x, 0, z); m.scale.setScalar(s); gold.group.add(m);
        }
        function placeChest(c, z) {
            Object.assign(c, { z, open: 0, opening: false, active: true });
            if (c.lid) c.lid.rotation.x = 0;
            c.group.visible = true; c.group.position.set(0, 0, z);
        }
        function openChest(c) {
            c.opening = true;
            burst(0, 1.6, c.z, c === gold ? 90 : 24, [0xffd23c, 0xffe98a, 0xffffff, 0xffb300], c === gold ? 1.6 : 1);
        }
        function updateChests(dt, dz) {
            for (const c of [chest, gold]) {
                if (!c.active) continue;
                c.z += dz; c.group.position.z = c.z;
                if (c.opening) { c.open = Math.min(1, c.open + dt * 3); if (c.lid) c.lid.rotation.x = -1.7 * c.open; }
                if (c.z > (c === gold ? 12 : 3.5)) { c.active = false; c.group.visible = false; }
            }
        }

        /* ---------- 一行（パーティー） ---------- */
        const party = { ids: [], lane: -1, x: 0 };
        const SLOTS = [[0, -0.5], [-1.25, 0.9], [1.25, 0.9], [0, 2.1]];
        function addToParty(id, z) {
            const a = actors[id], s = SLOTS[party.ids.length];
            party.ids.push(id);
            Object.assign(a, { slotX: s[0], slotZ: s[1], x: z === undefined ? s[0] : 0, z: z === undefined ? s[1] : z, state: z === undefined ? 'run' : 'wait' });
            a.turn = z === undefined ? Math.PI : 0;
            a.group.rotation.y = a.turn;
            setLoop(a, z === undefined ? 'Running_A' : 'Idle');
            if (z !== undefined) playOnce(id, 'Cheer');
        }
        function updateParty(dt, dz) {
            const tx = party.lane < 0 ? 0 : party.lane ? LANE_X : -LANE_X;
            party.x += (tx - party.x) * Math.min(1, dt * 9);
            for (const id of party.ids) {
                const a = actors[id];
                if (a.state === 'wait') {
                    a.z += dz;
                    if (a.z >= a.slotZ - 1.2) { a.state = 'run'; a.turn = Math.PI; setLoop(a, 'Running_A'); }
                } else if (a.state === 'run') {
                    a.x += (party.x + a.slotX - a.x) * Math.min(1, dt * 11);
                    a.z += (a.slotZ - a.z) * Math.min(1, dt * 5);
                }
            }
        }

        /* ---------- カメラ ---------- */
        let viewW = 1, viewH = 1, mode = 'menu', lite = !!opts.lite, shake = 0, camDist = 15, stage = null, menuHero = 'knight';
        function resize() {
            const r = canvas.getBoundingClientRect();
            viewW = Math.max(1, r.width); viewH = Math.max(1, r.height);
            renderer.setPixelRatio(lite ? 1 : Math.min(dpr, 1.75));
            renderer.setSize(viewW, viewH, false);
            placeCamera();
        }
        function placeCamera() {
            if (mode === 'menu' && stage && stage.width > 10 && stage.height > 10) {
                /* 4体が stage（画面の あいて いる ところ）に おさまる ように */
                const asp = stage.width / stage.height;
                camera.fov = 32; camera.aspect = asp;
                const half = Math.tan(T.MathUtils.degToRad(16));
                const dist = Math.max(4.6 / (half * asp), 2.3 / half);
                camera.position.set(0, 1.6 + dist * 0.16, dist + 0.6);
                camera.lookAt(0, 1.35, 0);
                camera.setViewOffset(stage.width, stage.height, -stage.left, -stage.top, viewW, viewH);
            } else {
                camera.clearViewOffset();
                camera.aspect = viewW / viewH;
                camera.fov = camera.aspect < 0.8 ? 58 : 48;
                const half = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
                camDist = Math.max(12.5, 4.5 / (half * camera.aspect));
                const sx = shake > 0 ? rnd(-1, 1) * shake * 0.4 : 0, sy = shake > 0 ? rnd(-1, 1) * shake * 0.4 : 0;
                camera.position.set(sx, camDist * 0.6 + sy, camDist * 0.8);
                camera.lookAt(0, 0, camera.aspect < 0.8 ? -5.5 : -7.5);
            }
            camera.updateProjectionMatrix();
        }

        /* ---------- 画面の きりかえ ---------- */
        const MENU_X = { knight: -3.3, mage: -1.1, archer: 1.1, bear: 3.3 };
        function showMenu(hero, levels) {
            mode = 'menu'; clear();
            for (const id in actors) {
                const a = actors[id];
                setGear(id, 1);
                a.state = 'menu'; a.turn = 0; a.group.rotation.y = 0; a.x = MENU_X[id]; a.z = 0;
                setLoop(a, 'Idle');
            }
            pickHero(hero, false);
            placeCamera();
        }
        function pickHero(id, cheer) { menuHero = id; if (cheer) playOnce(id, 'Cheer'); }
        /** タップした ところに いちばん 近い キャラクター */
        function charAt(px, py) {
            let best = null, bd = 90;
            for (const id in actors) {
                V.set(actors[id].x, 1.2, actors[id].z).project(camera);
                const d = Math.hypot((V.x + 1) / 2 * viewW - px, ((1 - V.y) / 2 * viewH - py) * 0.6);
                if (d < bd) { bd = d; best = id; }
            }
            return best;
        }
        function clear() {
            gates.forEach(hideGate);
            for (const c of [chest, gold]) { c.active = false; c.group.visible = false; }
            shots.length = 0; orb.visible = arrow.visible = slash.visible = guard.visible = false;
            slashT = guardT = shake = 0;
            bit.forEach((b, i) => { b.life = 0; M.makeScale(0, 0, 0); bits.setMatrixAt(i, M); });
            bits.instanceMatrix.needsUpdate = true; bitsAlive = 0;
            for (const id in actors) {
                const a = actors[id];
                a.mixer.stopAllAction(); a.loop = null; a.once = 0; a.onceAct = null; a.state = 'off';
            }
            party.ids = []; party.lane = -1; party.x = 0;
        }
        function startRun(hero) {
            mode = 'run'; clear(); setGear(hero, 1); addToParty(hero); placeCamera();
        }

        function step(dt, speed) {
            const dz = speed * dt;
            if (dz) {
                roadGroup.position.z = (roadGroup.position.z + dz) % TILE;
                moveScenery(dz);
            }
            for (const g of gates) {
                if (!g.active) continue;
                g.z += dz; g.group.position.z = g.z;
                /* とおりすぎた パネルは すぐ うすく して けす */
                if (g.resolved && g.z > 0) g.panels.forEach(p => { p.mat.opacity = Math.max(0, p.mat.opacity - dt * 0.7); });
                if (g.z > camDist * 0.45) hideGate(g);
            }
            if (mode === 'menu') {
                for (const id in actors) {
                    const a = actors[id], on = id === menuHero;
                    a.z += ((on ? 1.5 : -0.6) - a.z) * Math.min(1, dt * 8);
                }
            } else updateParty(dt, dz);
            updateActors(dt); updateBits(dt, dz); updateShots(dt); updateChests(dt, dz);
            if (slashT > 0) { slashT -= dt; slash.material.opacity = Math.max(0, slashT / 0.35); slash.rotation.z = -slashT * 7; slash.visible = slashT > 0; }
            if (guardT > 0) { guardT -= dt; guard.material.opacity = Math.max(0, guardT / 0.9) * 0.55; guard.position.set(party.x, 1, 0.5); guard.visible = guardT > 0; }
            if (shake > 0) { shake = Math.max(0, shake - dt * 1.8); placeCamera(); }
        }

        function setLite(v) {
            lite = !!v;
            for (const s of scenery) s.inst.count = lite ? s.lite : s.full;
            resize();
        }

        moveScenery(0);
        setLite(lite);

        return {
            gates, chest, gold, party, actors,
            render() { renderer.render(scene, camera); },
            warmUp() { gates.forEach(g => { g.group.visible = true; }); renderer.compile(scene, camera); gates.forEach(g => { g.group.visible = g.active; }); },
            refreshGlyphs() { drawAtlas(); atlasTex.needsUpdate = true; },
            setStage(r) { stage = r; placeCamera(); },
            crash() { shake = 0.6; for (const id of party.ids) if (actors[id].state === 'run') playOnce(id, 'Hit_A', 0.9); },
            skill(id) { playOnce(id, SKILL_ANIM[id], id === 'mage' ? 1.4 : 1.2); },
            /** ゴールで よろこぶ／ちからつきて すわる */
            finish(win) {
                for (const id of party.ids) {
                    const a = actors[id];
                    a.state = 'end';
                    if (win) { a.turn = 0; setLoop(a, 'Cheer'); } else setLoop(a, 'Sit_Floor_Idle');
                }
            },
            idle() { for (const id of party.ids) setLoop(actors[id], 'Idle'); },
            setLane(k) { party.lane = k; },
            resize, setLite, step, showMenu, pickHero, charAt, startRun, addToParty, setGear, assignGate, markGate, breakPanel,
            hideGate, burst, shoot, showSlash, showGuard, placeChest, openChest,
        };
    }
    root.KeisanQuestWorld = { createWorld, loadModels };
})(window);
