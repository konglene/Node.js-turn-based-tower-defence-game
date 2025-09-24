// importerer ting som trengs fra andre programmer
import * as THREE from 'three';
import { scene, camera, canvas } from './init.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { grid, TILE_SIZE, mapOffset } from './map.js';
import { getSelectedTower, getGold, canAfford, updateGold } from './hud.js';
import { getEnemies } from './enemy.js';

// variabler for tårnvisning og interaksjon
let towerHologram = null;
let rangeIndicator = null;
let cursorModel = null;
let hoveredTile = null;
let selectedKey = null;

// lagrer lastede tårnmodeller for å bruke senere
const loadedTowerModels = {};

// laster bullet modeller
const ammoLoader = new GLTFLoader();
const LOADED_AMMO = { BASIC: null, ADVANCED: null, SUPER: null };

// brukes for å sjekke musepeker posisjon relativt til rutenettet og kamera
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

// liste over all aktiv ammunisjon på mapet
const activeAmmo = [];

// Info om tårn og hvor sterke de er
export const TOWER_TYPES = {
    BASIC:    { name: 'Basic Tower',    model: '/models/weapon-cannon.glb',    damage: 20,   range: 55,  attackSpeed: 1,   cost: 50,  health: 160, ammoKey: 'BASIC', image: '/images/cannon.png' },
    ADVANCED: { name: 'Advanced Tower', model: '/models/weapon-ballista.glb',  damage: 45,   range: 110, attackSpeed: 1.2, cost: 200, health: 100, ammoKey: 'ADVANCED', image: '/images/balista.png' },
    SUPER:    { name: 'Super Tower',    model: '/models/weapon-turret.glb',     damage: 400, range: 85,  attackSpeed: 2,   cost: 500, health: 200, ammoKey: 'SUPER', image: '/images/turret.png' }
};

// laster inn tårn og ammo
export function loadTowerModels() {
    const loader = new GLTFLoader();
    return Promise.all(
        Object.entries(TOWER_TYPES).map(([key, cfg]) =>
            new Promise((res, rej) => loader.load(cfg.model, gltf => {
                loadedTowerModels[key] = gltf.scene;
                res();
            }, undefined, rej))
        )
    ).then(() => Promise.all([
        // laster forskjellige typer ammo
        new Promise((res, rej) => ammoLoader.load('/models/weapon-ammo-cannonball.glb', gltf => { LOADED_AMMO.BASIC    = gltf.scene;    res(); }, undefined, rej)),
        new Promise((res, rej) => ammoLoader.load('/models/weapon-ammo-arrow.glb',       gltf => { LOADED_AMMO.ADVANCED = gltf.scene; res(); }, undefined, rej)),
        new Promise((res, rej) => ammoLoader.load('/models/weapon-ammo-bullet.glb',      gltf => { LOADED_AMMO.SUPER    = gltf.scene;    res(); }, undefined, rej))
    ]));
}

// laster raycast som brukes til å se når man peker på tiles
export function loadCursorModel() {
    const loader = new GLTFLoader();
    return new Promise((res, rej) => {
        loader.load('/models/selection-a.glb', gltf => {
            cursorModel = gltf.scene;
            // stoper modellen i å blokkere raycasting
            cursorModel.traverse(c => { if(c.isMesh) c.raycast = () => null; });
            res();
        }, undefined, rej);
    });
}

// lager hologrammet og ringen som viser range
export function createTowerHologram(key) {
    if (towerHologram) scene.remove(towerHologram);
    if (rangeIndicator) scene.remove(rangeIndicator);
    if (!loadedTowerModels[key]) return;
    const cfg = TOWER_TYPES[key];

    towerHologram = loadedTowerModels[key].clone();
    towerHologram.scale.set(8,8,8);
    towerHologram.visible = false;
    scene.add(towerHologram);

    // lager sirkel som viser range
    const ring = new THREE.RingGeometry(0, cfg.range, 32);
    rangeIndicator = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({
        side: THREE.DoubleSide, transparent: true, opacity: 0.4, depthTest: false
    }));
    rangeIndicator.rotation.x = -Math.PI/2;
    rangeIndicator.visible = false;
    scene.add(rangeIndicator);
}

// oppdaterer cursor og viser tårnhologram der hvor det er mulig å bygge
export function updateCursor() {
    const sel = getSelectedTower();
    let newKey = null;
    if (sel) {
        const e = Object.entries(TOWER_TYPES).find(([,cfg]) => cfg.name === sel.name);
        newKey = e?.[0] ?? null;
    }
    if (newKey !== selectedKey) {
        selectedKey = newKey;
        if (selectedKey) createTowerHologram(selectedKey);
    }

    // bruker raycasting for å finne rute under musen
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(grid.flat().map(t => t.model), true);

    if (hoveredTile && cursorModel && cursorModel.parent === hoveredTile.model)
        hoveredTile.model.remove(cursorModel);
    hoveredTile = null;

    if (hits.length) {
        const pos = new THREE.Vector3();
        hits[0].object.getWorldPosition(pos);
        const gx = Math.floor((pos.x + mapOffset) / TILE_SIZE);
        const gz = Math.floor((pos.z + mapOffset) / TILE_SIZE);
        const tile = grid[gx]?.[gz] ?? null;
        if (tile) {
            hoveredTile = tile;
            if (cursorModel) {
                hoveredTile.model.add(cursorModel);
                cursorModel.position.set(0, 0.4, 0);
            }
            // vis hologram kun om tårn er valgt og ingen runde er aktiv
            if (towerHologram && sel) updateHologram(tile);
        }
    }

    if (!hoveredTile && towerHologram) {
        towerHologram.visible = false;
        rangeIndicator.visible = false;
    }
}

// skifter hologramets position og farger
function updateHologram(tile) {
    const sel = getSelectedTower();
    if (!sel) {
        towerHologram.visible = false;
        rangeIndicator.visible = false;
        return;
    }

    const cfg = TOWER_TYPES[selectedKey];
    const ok = tile.buildable && !tile.hasTower;

    // plasserer hologram og fargekoder de etter om de kan bygges
    towerHologram.position.copy(tile.model.position).add(new THREE.Vector3(0,4,0));
    towerHologram.visible = true;
    towerHologram.traverse(c => {
        if (c.isMesh) {
            c.material = c.material.clone();
            c.material.color.setHex(ok ? 0xffffff : 0xff0000);
            c.material.transparent = true;
            c.material.opacity = 0.7;
        }
    });

    // fikser plassering av range visning
    rangeIndicator.position.copy(tile.model.position).add(new THREE.Vector3(0,1.1,0));
    rangeIndicator.visible = true;
}

// venter på musen for å oppdatere markør og plassere tårn
export function setupTileIntersection() {
    window.addEventListener('mousemove', e => {
        mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
        mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
        updateCursor();
    });
    window.addEventListener('click', e => {
        if (e.target !== canvas) return;
        const sel = getSelectedTower();
        if (hoveredTile && sel) placeTower(hoveredTile, sel.name);
    });
}

// plasserer et nytt tårn på tile om man har nok penger
function placeTower(tile, name) {
    const entry = Object.entries(TOWER_TYPES).find(([,cfg]) => cfg.name === name);
    if (!entry || !tile.buildable || tile.hasTower) return;

    const [key, cfg] = entry;
    if (!canAfford(cfg.cost)) {
        console.log('Not enough gold!');
        return;
    }
    updateGold(getGold() - cfg.cost);

    const mesh = loadedTowerModels[key].clone();
    mesh.scale.set(8,8,8);
    const yOffset = key === 'SUPER' ? 2 : 1;
    mesh.position.copy(tile.model.position).add(new THREE.Vector3(0, yOffset, 0));
    scene.add(mesh);

    tile.hasTower = true;
    tile.tower = {
        model: mesh,
        damage: cfg.damage,
        range: cfg.range,
        attackSpeed: cfg.attackSpeed,
        health: cfg.health,
        cooldown: 0,
        ammoKey: cfg.ammoKey
    };
}

// oppdaterer alle tårn, roterer de og skyter på enemy
export function updateTowers(delta) {
    const enemies = getEnemies();
    for (const row of grid) {
        for (const tile of row) {
            if (!tile.hasTower) continue;
            const T = tile.tower;
            T.cooldown -= delta;
            if (T.cooldown > 0) continue;

            const pos = T.model.position;
            let target = null, md = Infinity;

            // finn nærmeste enemy i range
            for (const e of enemies) {
                const d = e.mesh.position.distanceTo(pos);
                if (d <= T.range && e.health > 0 && d < md) {
                    md = d; target = e;
                }
            }

            if (!target) {
                T.cooldown = 1 / T.attackSpeed;
                continue;
            }

            // roter mot enemy
            T.model.lookAt(target.mesh.position);

            // lag ny ammo og skyter mot enemies
            const ammoTpl = LOADED_AMMO[T.ammoKey];
            if (ammoTpl) {
                const ammo = ammoTpl.clone();
                ammo.position.copy(T.model.position).add(new THREE.Vector3(0, 2, 0));
                ammo.scale.set(5,5,5);
                ammo.lookAt(target.mesh.position);
                scene.add(ammo);

                activeAmmo.push({
                    mesh: ammo,
                    speed: 100,
                    damage: T.damage,
                    target,
                    life: 0
                });
            }

            T.cooldown = 1 / T.attackSpeed;
        }
    }
}

// kontrolerer all ammo i lufta: bevegelse og kollisjon
export function updateAmmo(delta) {
    for (let i = activeAmmo.length - 1; i >= 0; i--) {
        const a = activeAmmo[i];
        a.life += delta;

        const dir = a.target.mesh.position.clone().sub(a.mesh.position).normalize();
        a.mesh.position.addScaledVector(dir, a.speed * delta);

        // ser om ammo treffer en ememy
        if (a.mesh.position.distanceTo(a.target.mesh.position) < 1.0) {
            a.target.health -= a.damage;
            scene.remove(a.mesh);
            activeAmmo.splice(i, 1);
            continue;
        }

        // fjern kuler som har vært for lenge eller er utenfor mapet
        if (a.life > 2 || a.mesh.position.y < 0 || a.mesh.position.length() > 500) {
            scene.remove(a.mesh);
            activeAmmo.splice(i, 1);
        }
    }
}

// fjerner hologram og all aktiv ammo
export function clearHologram() {
    if (towerHologram) towerHologram.visible = false;
    if (rangeIndicator) rangeIndicator.visible = false;
    selectedKey = null;
    for (const a of activeAmmo) scene.remove(a.mesh);
    activeAmmo.length = 0;
}

// Nullstiller valgt for tårn og skjuler hologrammet
export function deselectTowerPreview() {
    selectedKey = null;
    if (towerHologram) towerHologram.visible = false;
    if (rangeIndicator) rangeIndicator.visible = false;
}