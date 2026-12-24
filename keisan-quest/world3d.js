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
    const rnd = (a, b) => a + Math.random() * (b - a);

    const BASE_FILES = ['knight', 'mage', 'rogue_hooded', 'barbarian', 'anims', 'floor_tile_large', 'barrier_column',
        'chest', 'chest_gold', 'coin_stack_large', 'arrow', 'building_castle_blue', 'mountain_A_grass',
        'tree_single_A', 'tree_single_B', 'trees_A_medium', 'rock_single_A'];
    /* ---------- 風景（1 → 10 で だんだん 暗く、大王の 城が 大きく なる） ----------
       scenery：[モデル, 大きさ, 数, 道からの 近さ, ひろがり, 「かるい」の 数] */
    const THEMES = [
        { sky: 0xa9defc, fog: [70, 150], ground: 0x7fc95a, hemi: [0xffffff, 0xb9c8a0, 2.3], sun: [0xfff4dd, 2.0], castle: ['building_castle_blue', 9], hill: 1,
          scenery: [['tree_single_A', 4, 26, 6.6, 16, 14], ['tree_single_B', 4, 22, 6.8, 16, 12], ['trees_A_medium', 4.5, 16, 14, 26, 8], ['rock_single_A', 5, 24, 5.6, 10, 8]] },
        { sky: 0xa9defc, fog: [75, 165], ground: 0x7fc95a, hemi: [0xffffff, 0xb9c8a0, 2.4], sun: [0xfff4dd, 2.1], castle: ['building_castle_red', 4], hill: 1,
          scenery: [['tree_single_A', 4, 26, 6.6, 16, 14], ['tree_single_B', 4, 22, 6.8, 16, 12], ['trees_A_medium', 4.5, 16, 14, 26, 8], ['bush', 4, 30, 5.6, 9, 12]] },
        { sky: 0xbfe9ff, fog: [75, 165], ground: 0xf3dfa0, hemi: [0xffffff, 0xe8d8b0, 2.4], sun: [0xfff4dd, 2.0], castle: ['building_castle_red', 5], hill: 0,
          scenery: [['food_burger', 3.6, 14, 7.6, 14, 7], ['food_ingredient_tomato', 3, 18, 6.6, 14, 8], ['food_ingredient_cheese', 3.2, 16, 7, 14, 7], ['food_stew', 3.4, 12, 7.4, 16, 6], ['crate_tomatoes', 1.3, 14, 6.8, 14, 6], ['tree_single_B', 4, 14, 12, 18, 6]] },
        { sky: 0xb4dcf5, fog: [70, 160], ground: 0xa7c98a, hemi: [0xffffff, 0xc0c4b0, 2.3], sun: [0xffefd0, 2.0], castle: ['building_castle_red', 6], hill: 0,
          scenery: [['building_A_withoutBase', 4.6, 9, 9.5, 12, 5], ['building_B_withoutBase', 4.6, 8, 10, 14, 5], ['building_C_withoutBase', 4.6, 7, 11, 16, 4], ['building_D_withoutBase', 4.6, 7, 12, 18, 4], ['bush', 4, 26, 5.6, 4, 10], ['streetlight', 4, 16, 5.4, 0.3, 8]] },
        { sky: 0xffd9a8, fog: [65, 155], ground: 0xc9a45a, hemi: [0xfff0dc, 0xb89a70, 2.2], sun: [0xffd9a0, 2.0], castle: ['building_castle_red', 7], hill: 1,
          scenery: [['tree_pine_orange_medium', 1.15, 26, 7.4, 16, 12], ['tree_pine_yellow_medium', 1.15, 22, 7.6, 18, 10], ['rock_single_A', 5, 20, 5.8, 10, 8]] },
        { sky: 0xf59b6b, fog: [60, 150], ground: 0xa87850, hemi: [0xffd8bc, 0x8a6248, 2.1], sun: [0xffa860, 2.0], castle: ['building_castle_red', 8], hill: 1,
          scenery: [['mountain_A_grass', 5, 14, 13, 22, 8], ['rock_single_A', 9, 34, 6.4, 14, 14], ['rock_single_A', 20, 12, 10, 16, 6], ['tree_dead_medium', 1.1, 12, 7, 14, 6]] },
        { sky: 0x9a6c9c, fog: [55, 145], ground: 0x7d6a48, hemi: [0xe8c8e0, 0x6a5848, 1.95], sun: [0xffa070, 1.5], castle: ['building_castle_red', 9.5], hill: 0,
          scenery: [['pumpkin_orange', 2, 30, 5.8, 12, 12], ['pumpkin_orange_jackolantern', 1.6, 16, 6.2, 9, 8], ['pumpkin_yellow', 1.9, 22, 6, 14, 8], ['tree_dead_large', 1.4, 12, 8.5, 16, 6], ['post_lantern', 1.1, 12, 5.6, 0.4, 6]] },
        { sky: 0x2c3e70, fog: [48, 140], ground: 0x2f5648, hemi: [0xb0c4ff, 0x30483c, 1.75], sun: [0xc4d4ff, 1.4], castle: ['building_castle_red', 11], hill: 0,
          scenery: [['tree_single_A', 5, 28, 6.8, 14, 14], ['trees_A_medium', 5.5, 18, 13, 24, 8], ['tree_dead_large', 1.5, 12, 7.8, 12, 6], ['post_lantern', 1.1, 14, 5.6, 0.4, 7]] },
        { sky: 0x4b5a58, fog: [32, 120], ground: 0x48544a, hemi: [0xc8d8cc, 0x3c443c, 1.65], sun: [0xcfe0d4, 1.2], castle: ['building_castle_red', 12.5], hill: 0,
          scenery: [['gravestone', 1.3, 26, 6, 13, 12], ['grave_A', 1.2, 18, 6.4, 14, 8], ['tree_dead_large', 1.5, 14, 8, 15, 7], ['crypt', 0.9, 6, 15, 14, 4], ['shrine_candles', 1.3, 12, 5.8, 3, 6]] },
        { sky: 0x2a2028, fog: [30, 105], ground: 0x3a3034, hemi: [0xe0c0a8, 0x382c30, 1.55], sun: [0xffb070, 1.35], castle: ['building_castle_red', 14], hill: 0,
          scenery: [['pillar_decorated', 1.7, 24, 6.4, 0.2, 14], ['pillar_decorated', 2, 20, 12, 0.4, 10], ['shrine_candles', 1.4, 18, 5.6, 1.4, 8], ['post_skull', 1, 8, 8.6, 1.5, 4]] },
        { sky: 0x4a1636, fog: [45, 150], ground: 0x2c1c2a, hemi: [0xffb8cc, 0x2c1828, 1.55], sun: [0xff8080, 1.5], castle: ['building_castle_red', 17], hill: 0,
          scenery: [['pillar_decorated', 1.8, 14, 6.6, 0.3, 8], ['post_skull', 1.2, 12, 5.7, 0.4, 6], ['tree_dead_large', 1.8, 16, 9, 16, 8], ['shrine_candles', 1.5, 14, 5.8, 3, 7], ['crypt', 1, 5, 17, 12, 3]] },
    ];
    /* ボス：おなじ 骨ぐみの 4しゅるいを、色・大きさ・もちもので 10体に */
    const BOSSES = [null,
        { file: 'Skeleton_Minion', scale: 1.75, tint: 0xffffff },
        { file: 'Skeleton_Minion', scale: 2.05, tint: 0xffc890, gear: 'Skeleton_Blade' },
        { file: 'Skeleton_Rogue', scale: 1.9, tint: 0xffffff, gear: 'Skeleton_Blade' },
        { file: 'Skeleton_Rogue', scale: 2.05, tint: 0xb8f0a0, gear: 'Skeleton_Crossbow' },
        { file: 'Skeleton_Warrior', scale: 1.95, tint: 0xffffff, gear: 'Skeleton_Axe' },
        { file: 'Skeleton_Mage', scale: 2.05, tint: 0xffffff, gear: 'Skeleton_Staff' },
        { file: 'Skeleton_Rogue', scale: 2.25, tint: 0x8c8cff, gear: 'Skeleton_Blade' },
        { file: 'Skeleton_Warrior', scale: 2.2, tint: 0x9cd0ff, gear: 'Skeleton_Axe' },
        { file: 'Skeleton_Mage', scale: 2.35, tint: 0xc8a0ff, gear: 'Skeleton_Staff' },
        { file: 'Skeleton_Warrior', scale: 2.75, tint: 0xffc860, gear: 'Skeleton_Axe' },
    ];
    /* とくべつな 仲間。ボスと 同時に 出るので、おなじ ファイルを べつに 読みこむ */
    const FRIENDS = {
        skmage: { file: 'Skeleton_Mage', gear: 'Skeleton_Staff', scale: 1, slot: [-1.9, 2.5], menuX: -2.2 },
        king: { file: 'Skeleton_Warrior', gear: 'Skeleton_Axe', scale: 1.05, tint: 0xffc860, slot: [1.9, 2.5], menuX: 2.2 },
    };
    const BOSS_Z = -17, BOSS_PANEL_Z = -15;
    /** ステージに いる モデルの 名前 */
    function filesFor(n) {
        const t = THEMES[n], b = BOSSES[n];
        return [t.castle[0], ...t.scenery.map(x => x[0])].concat(b ? [b.file] : [], b && b.gear ? [b.gear] : []);
    }
    const CHAR_FILE = { knight: 'knight', mage: 'mage', archer: 'rogue_hooded', bear: 'barbarian' };
    /* もちもの（モデルに さいしょから 入って いる 部品）：[ふつう, アイテム「武器」を もって いる とき] */
    const GEAR = {
        knight: [['1H_Sword', 'Round_Shield'], ['2H_Sword']],
        mage: [['1H_Wand'], ['2H_Staff', 'Spellbook_open']],
        archer: [['1H_Crossbow'], ['2H_Crossbow', 'Knife_Offhand']],
        bear: [['1H_Axe'], ['2H_Axe']],
    };
    const ALL_GEAR = /^(1H_|2H_|Round_Shield|Badge_Shield|Spellbook|Knife|Barbarian_Round_Shield)/;
    /* アイテムの 色：[部品, (色あい 0〜1, あざやかさ, 明るさ) → あたらしい 色] */
    const DYE = {
        knight: { hat: ['Knight_Helmet', (h, s, l) => s < 0.35 ? [0.125, 0.9, l * 0.85] : [h, s, l]], cape: ['Knight_Cape', (h, s, l) => [0.6, s, l]] },
        mage: { hat: ['Mage_Hat', (h, s, l) => h > 0.55 && h < 0.85 ? [0.98, Math.min(1, s * 2.2), l] : [h, s, l]], cape: ['Mage_Cape', (h, s, l) => [0.5, s, l]] },
        archer: { hat: ['Rogue_Head_Hooded', (h, s, l) => h > 0.25 && h < 0.5 ? [0.78, s * 0.8, l * 1.1] : [h, s, l]], cape: ['Rogue_Cape', (h, s, l) => h > 0.25 && h < 0.5 ? [0.06, 0.95, Math.min(0.6, l * 1.5)] : [h, s, l]] },
        bear: { hat: ['Barbarian_Hat', (h, s, l) => s < 0.45 && l > 0.12 ? [0.1, 0.25, Math.min(0.94, l + 0.5)] : [h, s, l]], cape: ['Barbarian_Cape', (h, s, l) => [0.98, 0.75, Math.min(0.6, l * 1.25)]] },
    };
    const SKILL_ANIM = { knight: '1H_Melee_Attack_Slice_Diagonal', mage: 'Spellcast_Shoot', archer: '2H_Ranged_Shoot', bear: 'Block_Hit' };

    /** まだ 読みこんで いない モデルだけ 読みこむ */
    const loader = new root.GLTFLoader(), cache = {};
    async function loadFiles(files, onProgress) {
        let done = 0;
        await Promise.all(files.map(async f => {
            cache[f] = cache[f] || loader.loadAsync(`assets/models/${FRIENDS[f] ? FRIENDS[f].file : f}.glb`).catch(e => { delete cache[f]; throw e; });
            const m = await cache[f];
            if (!m.ready) { m.ready = true; m.scene.traverse(o => { if (o.isMesh) o.material = light(o.material); }); }
            models[f] = m;
            if (onProgress) onProgress(++done / files.length);
        }));
    }
    const models = {};
    /* 材質は かるい Lambert に。おなじ 絵の 材質は 1つに まとめる（GPU へ 絵を なんまいも おくらない） */
    const matCache = new Map();
    function light(m) {
        const key = `${m.name}|${m.color.getHex()}`;
        if (!matCache.has(key)) {
            matCache.set(key, m.map ? new T.MeshLambertMaterial({ map: m.map, color: m.color }) : new T.MeshBasicMaterial({ color: 0xfff27a, fog: false }));
        }
        return matCache.get(key);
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

    function createWorld(canvas, opts) {
        const dpr = root.devicePixelRatio || 1;
        const renderer = new T.WebGLRenderer({ canvas, antialias: dpr < 1.5, powerPreference: 'high-performance', stencil: false });
        const scene = new T.Scene();
        scene.background = new T.Color(THEMES[0].sky);
        scene.fog = new T.Fog(THEMES[0].sky, 70, 150);
        const camera = new T.PerspectiveCamera(50, 1, 0.5, 260);
        const hemi = new T.HemisphereLight(0xffffff, 0xb9c8a0, 2.3);
        const sun = new T.DirectionalLight(0xfff4dd, 2.0);
        sun.position.set(5, 10, 7);
        scene.add(hemi, sun);

        /** 動かない モデルを 1つの 形に（ちぢめた 数を ふつうの 小数に もどし、部品を まとめて から 大きさを かける） */
        function bake(name, scale) {
            const sc = models[name].scene, out = { position: [], normal: [], uv: [] }, index = [];
            let material = null, base = 0;
            const p = new T.Vector3(), nm = new T.Matrix3();
            sc.updateMatrixWorld(true);
            sc.traverse(o => {
                if (!o.isMesh) return;
                material = material || o.material;
                nm.getNormalMatrix(o.matrixWorld);
                const at = o.geometry.attributes;
                for (let i = 0; i < at.position.count; i++) {
                    p.fromBufferAttribute(at.position, i).applyMatrix4(o.matrixWorld); out.position.push(p.x, p.y, p.z);
                    p.fromBufferAttribute(at.normal, i).applyMatrix3(nm).normalize(); out.normal.push(p.x, p.y, p.z);
                    out.uv.push(at.uv.getX(i), at.uv.getY(i));
                }
                for (let i = 0; i < o.geometry.index.count; i++) index.push(o.geometry.index.getX(i) + base);
                base += at.position.count;
            });
            const g = new T.BufferGeometry();
            g.setAttribute('position', new T.Float32BufferAttribute(out.position, 3));
            g.setAttribute('normal', new T.Float32BufferAttribute(out.normal, 3));
            g.setAttribute('uv', new T.Float32BufferAttribute(out.uv, 2));
            g.setIndex(index);
            if (/^building_|^food_/.test(name)) { g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y, 0); }
            if (scale) g.scale(scale, scale, scale);
            return { geometry: g, material };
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
        let scenery = [], far = [], themeNow = -1;
        function addScenery([name, scale, n, near, spread, few]) {
            const b = bake(name, scale);
            const inst = new T.InstancedMesh(b.geometry, b.material, n);
            inst.frustumCulled = false;
            /* 柱や 街灯のように ひろがりの 小さい ものは おなじ あいだで ならべる */
            const row = spread < 0.6, city = /^building_/.test(name);
            const list = [];
            for (let i = 0; i < n; i++) {
                const side = i % 2 ? 1 : -1;
                list.push({
                    x: side * (near + Math.random() * spread), z: NEAR_Z - (row ? (i >> 1) * 2 + 1 : i + Math.random()) * SPAN / n,
                    r: row || city ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : rnd(0, 6.28), s: row ? 1 : rnd(0.8, 1.25),
                });
            }
            scene.add(inst);
            inst.count = lite ? few : n;
            scenery.push({ inst, list, full: n, lite: few });
        }
        /** 空・光の 色だけ かえる（さいごに 空が はれる ときにも つかう） */
        function setLight(n) {
            const t = THEMES[n];
            scene.background.setHex(t.sky); scene.fog.color.setHex(t.sky); scene.fog.near = t.fog[0]; scene.fog.far = t.fog[1];
            hemi.color.setHex(t.hemi[0]); hemi.groundColor.setHex(t.hemi[1]); hemi.intensity = t.hemi[2];
            sun.color.setHex(t.sun[0]); sun.intensity = t.sun[1];
            ground.material.color.setHex(t.ground);
        }
        /** 風景を かえる（0：自由モード・1〜10：ステージ）。モデルは さきに loadTheme で 読みこむ */
        function setTheme(n) {
            setLight(n);
            if (n === themeNow) return;
            themeNow = n;
            for (const x of scenery) { scene.remove(x.inst); x.inst.geometry.dispose(); x.inst.dispose(); }
            for (const x of far) { scene.remove(x); x.geometry.dispose(); }
            scenery = []; far = [];
            const t = THEMES[n];
            t.scenery.forEach(addScenery);
            const addFar = (b, x, y, z, k) => { const m = new T.Mesh(b.geometry, b.material); m.position.set(x, y, z); m.scale.setScalar(k); scene.add(m); far.push(m); };
            addFar(bake(t.castle[0], t.castle[1]), 0, 0, -118 + n * 4.2, 1);
            if (t.hill) { const h = [[-42, -125, 1], [44, -128, 1.2], [-82, -118, 1.3], [86, -122, 1]]; for (const [x, z, k] of h) addFar(bake('mountain_A_grass', 22), x, -0.5, z, k); }
            moveScenery(0);
        }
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
        const shadeMat = new T.MeshBasicMaterial({ color: 0x3b4a5c });
        function makeActor(id, model) {
            const group = new T.Group();
            group.add(model);
            model.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.userData.mat = o.material; } });
            const shadow = new T.Mesh(new T.PlaneGeometry(2, 2), blob);
            shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.04;
            group.add(shadow);
            group.visible = false;
            scene.add(group);
            const mixer = new T.AnimationMixer(model), act = {};
            for (const n in clips) act[n] = mixer.clipAction(clips[n]);
            return { id, group, model, mixer, act, loop: null, once: 0, x: 0, z: 0, slotX: 0, slotZ: 0, state: 'off', turn: 0 };
        }
        for (const id in CHAR_FILE) actors[id] = makeActor(id, models[CHAR_FILE[id]].scene);
        /* とくべつな 仲間（はじめて ひつように なった ときに 読みこむ） */
        const friends = {};
        const who = id => actors[id] || friends[id];
        async function loadFriends(ids) {
            const need = ids.filter(id => !friends[id]);
            await loadFiles(need.flatMap(id => [id, FRIENDS[id].gear]));
            for (const id of need) {
                if (friends[id]) continue;
                const f = FRIENDS[id], a = friends[id] = makeActor(id, models[id].scene);
                a.model.traverse(o => { if (o.isMesh && f.tint && o.material.map) { o.material = o.material.clone(); o.material.color.setHex(f.tint); } });
                a.model.getObjectByName('handslotr').add(models[f.gear].scene.clone());
                a.group.scale.setScalar(f.scale);
            }
        }
        /* アイテムの 色ちがいの 材質（はじめて つかう ときに 1回だけ つくる） */
        const dyed = {};
        function dyeMaterial(id, kind, base) {
            const key = id + kind;
            if (dyed[key]) return dyed[key];
            const f = DYE[id][kind][1], c = document.createElement('canvas'), N = 256;
            c.width = c.height = N;
            const g = c.getContext('2d', { willReadFrequently: true });
            g.drawImage(base.map.image, 0, 0, N, N);
            const im = g.getImageData(0, 0, N, N), d = im.data, col = new T.Color(), hsl = {};
            for (let i = 0; i < d.length; i += 4) {
                col.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, T.LinearSRGBColorSpace).getHSL(hsl, T.LinearSRGBColorSpace);
                col.setHSL(...f(hsl.h, hsl.s, hsl.l), T.LinearSRGBColorSpace);
                d[i] = col.r * 255; d[i + 1] = col.g * 255; d[i + 2] = col.b * 255;
            }
            g.putImageData(im, 0, 0);
            const t = new T.CanvasTexture(c);
            t.flipY = base.map.flipY; t.colorSpace = base.map.colorSpace;
            return (dyed[key] = new T.MeshLambertMaterial({ map: t }));
        }
        /** 見た目：items＝もって いる アイテム、locked＝まだ 仲間に なって いない（かげだけ） */
        function setLook(id, items, locked) {
            const on = GEAR[id][items.includes('weapon') ? 1 : 0];
            actors[id].model.traverse(o => {
                if (!o.isMesh) return;
                if (ALL_GEAR.test(o.name)) o.visible = on.some(n => o.name === n || o.name.startsWith(n + '_') && !on.includes(o.name) && !/open/.test(o.name));
                o.material = o.userData.mat;
                for (const k of ['hat', 'cape']) if (items.includes(k) && o.name.startsWith(DYE[id][k][0])) o.material = dyeMaterial(id, k, o.userData.mat);
                if (locked) o.material = shadeMat;
            });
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
            const a = typeof id === 'string' ? who(id) : id, x = a.act[name];
            if (a.onceAct && a.onceAct !== x) a.onceAct.stop();
            x.reset().setLoop(T.LoopOnce, 1); x.clampWhenFinished = true;
            x.setEffectiveTimeScale(speed || 1).setEffectiveWeight(1).fadeIn(0.08).play();
            if (a.loop) a.act[a.loop].setEffectiveWeight(0.0001);
            a.onceAct = x; a.once = x.getClip().duration / (speed || 1) - 0.1;
        }
        function updateActors(dt) {
            for (const a of [...Object.values(actors), ...Object.values(friends), ...Object.values(bosses)]) {
                a.group.visible = a.state !== 'off';
                if (a.state === 'off') continue;
                if (a.once > 0) {
                    a.once -= dt;
                    if (a.once <= 0 && a.state !== 'dead') {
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

        /* ---------- ボス ---------- */
        const bosses = {};
        let boss = null;
        function placeBoss(n) {
            const b = BOSSES[n];
            const a = bosses[b.file] || (bosses[b.file] = makeActor(b.file, models[b.file].scene));
            if (a.held) a.held.removeFromParent();
            a.model.traverse(o => {
                if (!o.isMesh || !o.userData.mat.map) return;
                o.material = o.userData.mat.clone(); o.material.color.setHex(b.tint);
            });
            if (b.gear) {
                a.held = models[b.gear].scene.clone();
                a.model.getObjectByName('handslotr').add(a.held);
            }
            a.mixer.stopAllAction(); a.loop = null; a.once = 0; a.onceAct = null;
            Object.assign(a, { x: 0, z: BOSS_Z, turn: 0, state: 'boss' });
            a.group.rotation.set(0, 0, 0); a.group.scale.setScalar(b.scale);
            setLoop(a, 'Idle'); playOnce(a, 'Cheer');
            boss = a;
            burst(0, 2.5, BOSS_Z, 40, [0x6b4a8a, 0xffffff, 0x3a2a4a], 1.3);
        }
        const bossAct = { attack: ['1H_Melee_Attack_Slice_Diagonal', 1.1], hit: ['Hit_A', 0.9], cast: ['Spellcast_Shoot', 1.2] };
        function bossDo(k) { if (boss) playOnce(boss, ...bossAct[k]); }
        function bossDie() {
            playOnce(boss, 'Death_A', 0.9); boss.state = 'dead';
            burst(0, 2.5, BOSS_Z, 60, [0xffffff, 0xf3e6c8, 0xffd23c], 1.6);
        }
        function removeBoss() {
            if (!boss) return;
            burst(0, 1, BOSS_Z, 30, [0xffffff, 0xd8c8ff], 1);
            boss.state = 'off'; boss = null;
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
            Object.assign(g, { q, z, active: true, resolved: false, broken: [false, false], acted: false, hinted: false, busy: false, aimed: false, cut: false, met: false, power: undefined });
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
            const mesh = kind === 'arrow' || kind === 'archer' ? arrow : orb, a = who(from);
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
        let wallOn = false;
        function showGuard() { guardT = 0.9; guard.visible = true; }
        function setWall(v) { wallOn = v; if (v) guard.visible = true; }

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
        let moving = true;
        /** 走る／立ち止まる（ボス戦・時の魔法） */
        function setMoving(v) {
            if (v === moving) return;
            moving = v;
            for (const id of party.ids) if (who(id).state === 'run') setLoop(who(id), v ? 'Running_A' : 'Idle');
        }
        const SLOTS = [[0, -0.5], [-1.25, 0.9], [1.25, 0.9], [0, 2.1]];
        function addToParty(id, z) {
            const a = who(id), s = FRIENDS[id] ? FRIENDS[id].slot : SLOTS[party.ids.filter(x => !FRIENDS[x]).length];
            party.ids.push(id);
            Object.assign(a, { slotX: s[0], slotZ: s[1], x: z === undefined ? s[0] : 0, z: z === undefined ? s[1] : z, state: z === undefined ? 'run' : 'wait' });
            a.turn = z === undefined ? Math.PI : 0;
            a.group.rotation.y = a.turn;
            setLoop(a, z === undefined && moving ? 'Running_A' : 'Idle');
            if (z !== undefined) playOnce(id, 'Cheer');
        }
        function updateParty(dt, dz) {
            const tx = party.lane < 0 ? 0 : party.lane ? LANE_X : -LANE_X;
            party.x += (tx - party.x) * Math.min(1, dt * 9);
            for (const id of party.ids) {
                const a = who(id);
                if (a.state === 'wait') {
                    a.z += Math.max(dz, dt * 7);
                    if (a.z >= a.slotZ - 1.2) { a.state = 'run'; a.turn = Math.PI; setLoop(a, moving ? 'Running_A' : 'Idle'); }
                } else if (a.state === 'run') {
                    /* とくべつな 仲間は 道の はしから はみ出さない */
                    const to = party.x + a.slotX, edge = FRIENDS[id] ? 3.2 : 9;
                    a.x += (Math.max(-edge, Math.min(edge, to)) - a.x) * Math.min(1, dt * 11);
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
                /* ひくい カメラ：とおくの パネルも ボスも、問題の 板に かくれず 見える */
                const tall = camera.aspect < 0.8;
                camera.position.set(sx, camDist * 0.4 + sy, camDist * (tall ? 0.95 : 0.98));
                camera.lookAt(0, tall ? 2.4 : 2.7, -8);
            }
            camera.updateProjectionMatrix();
        }

        /* ---------- 画面の きりかえ ---------- */
        const MENU_X = { knight: -3.3, mage: -1.1, archer: 1.1, bear: 3.3 };
        /** look：{id: {items, locked}} ／ extra：いる とくべつな 仲間（うしろに 立つ） */
        function showMenu(hero, look, extra) {
            mode = 'menu'; clear();
            for (const id in actors) {
                const a = actors[id];
                setLook(id, look[id].items, look[id].locked);
                a.state = 'menu'; a.turn = 0; a.group.rotation.y = 0; a.x = MENU_X[id]; a.z = 0;
                setLoop(a, 'Idle');
            }
            for (const id of extra || []) {
                const a = friends[id];
                if (!a) continue;
                a.state = 'menu'; a.turn = 0; a.group.rotation.y = 0; a.x = FRIENDS[id].menuX; a.z = -2.6;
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
            slashT = guardT = shake = 0; wallOn = false; moving = true;
            if (boss) { boss.state = 'off'; boss = null; }
            for (const k in bosses) { bosses[k].state = 'off'; bosses[k].group.visible = false; }
            bit.forEach((b, i) => { b.life = 0; M.makeScale(0, 0, 0); bits.setMatrixAt(i, M); });
            bits.instanceMatrix.needsUpdate = true; bitsAlive = 0;
            for (const a of [...Object.values(actors), ...Object.values(friends)]) {
                a.mixer.stopAllAction(); a.loop = null; a.once = 0; a.onceAct = null; a.state = 'off';
            }
            party.ids = []; party.lane = -1; party.x = 0;
        }
        function startRun(members, extra) {
            mode = 'run'; clear();
            for (const m of members) { setLook(m.id, m.items); addToParty(m.id); }
            for (const id of extra || []) addToParty(id);
            placeCamera();
        }

        /** speed：道の はやさ ／ gateSpeed：パネルの はやさ（ボス戦では 道は 止まって パネルだけ 来る） */
        function step(dt, speed, gateSpeed) {
            const dz = speed * dt, gz = gateSpeed === undefined ? dz : gateSpeed * dt;
            if (dz) {
                roadGroup.position.z = (roadGroup.position.z + dz) % TILE;
                moveScenery(dz);
            }
            for (const g of gates) {
                if (!g.active) continue;
                g.z += gz; g.group.position.z = g.z;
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
            if (guard.visible) { guardT = Math.max(0, guardT - dt); guard.material.opacity = Math.max(guardT / 0.9 * 0.55, wallOn ? 0.2 : 0); guard.position.set(party.x, 1, 0.5); guard.visible = guardT > 0 || wallOn; }
            if (shake > 0) { shake = Math.max(0, shake - dt * 1.8); placeCamera(); }
        }

        function setLite(v) {
            lite = !!v;
            for (const s of scenery) s.inst.count = lite ? s.lite : s.full;
            resize();
        }

        setTheme(0);
        setLite(lite);

        return {
            gates, chest, gold, party, actors, BOSS_PANEL_Z,
            loadFriends, friends,
            loadTheme: (n, p) => loadFiles(filesFor(n), p),
            get boss() { return boss; },
            setTheme, setLight, setMoving, setWall, setLook, placeBoss, bossDo, bossDie, removeBoss,
            render() { renderer.render(scene, camera); },
            warmUp() { gates.forEach(g => { g.group.visible = true; }); renderer.compile(scene, camera); gates.forEach(g => { g.group.visible = g.active; }); },
            refreshGlyphs() { drawAtlas(); atlasTex.needsUpdate = true; },
            setStage(r) { stage = r; placeCamera(); },
            crash() { shake = 0.6; for (const id of party.ids) if (who(id).state === 'run') playOnce(id, 'Hit_A', 0.9); },
            cheer(id) { playOnce(id, 'Cheer', 1.6); },
            skill(id) { playOnce(id, SKILL_ANIM[id] || 'Spellcast_Shoot', id === 'mage' ? 1.4 : 1.2); },
            /** ゴールで よろこぶ／ちからつきて すわる */
            finish(win) {
                for (const id of party.ids) {
                    const a = who(id);
                    a.state = 'end';
                    if (win) { a.turn = 0; setLoop(a, 'Cheer'); } else setLoop(a, 'Sit_Floor_Idle');
                }
            },
            idle() { for (const id of party.ids) setLoop(who(id), 'Idle'); },
            setLane(k) { party.lane = k; },
            resize, setLite, step, showMenu, pickHero, charAt, startRun, addToParty, assignGate, markGate, breakPanel,
            hideGate, burst, shoot, showSlash, showGuard, placeChest, openChest,
        };
    }
    root.KeisanQuestWorld = { createWorld, loadBase: p => loadFiles(BASE_FILES, p) };
})(window);
