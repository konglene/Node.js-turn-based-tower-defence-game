// enemy.js
// nødvendige funksjoner fra andre programmer
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { scene } from './init.js';
import { grid, TILE_SIZE, mapOffset } from './map.js';
import { addGold, setRoundActive, showReminder, lose } from './hud.js';
import { getSpeedMultiplier } from './hud.js';

// typer fiender og stats
export const ENEMY_TYPES = {
    BASIC:    { name: 'Basic Enemy',    model: '/models/enemy-ufo-a.glb', damage: 10,  attackSpeed: 1,   health: 100, speed: 5 },
    ADVANCED: { name: 'Advanced Enemy', model: '/models/enemy-ufo-b.glb', damage: 20,  attackSpeed: 0.8, health: 120, speed: 4 },
    SUPER:    { name: 'Super Enemy',    model: '/models/enemy-ufo-c.glb', damage: 30,  attackSpeed: 1.2, health: 200, speed: 3 }
};

// lager variabler
const loader = new GLTFLoader();
const laserLoader = new GLTFLoader();
const ENEMY_MODELS = [
    ENEMY_TYPES.BASIC.model,
    ENEMY_TYPES.ADVANCED.model,
    ENEMY_TYPES.SUPER.model
];

let loadedLaser = null; // Ferdig lastet laser-modell
const loadedEnemyModels = []; // Ferdig lastede fiende-modeller
const spawnedEnemies = []; // Aktive fiender i spillet
const activeLasers   = []; // Aktive laserskudd
let roundEnded       = false;
let remainingEnemies = 0;

// laster inn alle enemy og laser modeller
export function loadEnemyModels() {
    return Promise.all(
        ENEMY_MODELS.map(path =>
            new Promise((res, rej) =>
                loader.load(path, gltf => {
                    loadedEnemyModels.push(gltf.scene);
                    res();
                }, undefined, rej)
            )
        )
    ).then(() =>
        new Promise((res, rej) =>
            laserLoader.load('/models/lazer_bullet.glb', gltf => {
                loadedLaser = gltf.scene;
                res();
            }, undefined, rej)
        )
    );
}

export function getEnemies() {
    return spawnedEnemies;
}

// velger hvilken side fiender skal spawne
export function pickSpawnEdge() {
    const edges = ['north','south','east','west'];
    return edges[Math.floor(Math.random()*edges.length)];
}

// lager en rød linje som viser hvor fiender spawner
export function drawSpawnEdge(edge) {
    if (scene.spawnIndicator) scene.remove(scene.spawnIndicator);
    const size = grid.length * TILE_SIZE, half = size/2;
    let start, end;
    switch(edge){
        case 'north': start = new THREE.Vector3(-half,10.1,-half); end = new THREE.Vector3( half,10.1,-half); break;
        case 'south': start = new THREE.Vector3(-half,10.1, half); end = new THREE.Vector3( half,10.1, half); break;
        case 'east':  start = new THREE.Vector3( half,10.1,-half); end = new THREE.Vector3( half,10.1, half); break;
        case 'west':  start = new THREE.Vector3(-half,10.1,-half); end = new THREE.Vector3(-half,10.1, half); break;
        default: return;
    }
    const mat = new THREE.LineBasicMaterial({ color: 0xff0000 });
    const geom = new THREE.BufferGeometry().setFromPoints([start,end]);
    const line = new THREE.Line(geom, mat);
    scene.add(line);
    scene.spawnIndicator = line;
}

// spawner fiender på valgt kant
export function spawnEnemies(edge, count, enemyType) {
    // Viser påminnelse hvis spiller ikke har plassert noen tårn
    if (remainingEnemies === 0 && count > 0) {
        const anyTowers = grid.flat().some(tile => tile.hasTower);
        if (!anyTowers) {
            showReminder('Place at least one tower to start!');
            return;
        }
    }

    if (!edge) edge = pickSpawnEdge();
    remainingEnemies += count;
    const size = grid.length * TILE_SIZE, half = size/2;
    for (let i = 0; i < count; i++) {
        let x, z;
        switch(edge){
            case 'north': x = -half + Math.random()*size; z = -half - TILE_SIZE; break;
            case 'south': x = -half + Math.random()*size; z =  half + TILE_SIZE; break;
            case 'east':  x =  half + TILE_SIZE;          z = -half + Math.random()*size; break;
            case 'west':  x = -half - TILE_SIZE;          z = -half + Math.random()*size; break;
        }
        spawnSingleEnemy(new THREE.Vector3(x, 8, z), enemyType);
    }
}

// spawner en enkelt fiende
function spawnSingleEnemy(pos, enemyType) {
    const types = Object.values(ENEMY_TYPES);
    const idx = types.indexOf(enemyType);
    if (idx < 0 || !loadedEnemyModels[idx]) {
        console.error('Invalid enemy type/model', enemyType);
        return;
    }
    const mesh = loadedEnemyModels[idx].clone();
    mesh.position.copy(pos);
    mesh.scale.set(5,5,5);
    scene.add(mesh);

    // finner ut tilen den spawner på
    const ix = THREE.MathUtils.clamp(Math.floor((pos.x + mapOffset)/TILE_SIZE), 0, grid.length-1);
    const iz = THREE.MathUtils.clamp(Math.floor((pos.z + mapOffset)/TILE_SIZE), 0, grid[0].length-1);
    const tile = grid[ix]?.[iz];
    if (!tile) return;

    spawnedEnemies.push({
        mesh,
        currentTile: tile,
        targetTower: null,
        state: 'seeking',
        path: [],
        attackTimer: 0,
        health:    enemyType.health,
        damage:    enemyType.damage,
        attackSpeed: enemyType.attackSpeed,
        speed:     enemyType.speed
    });
}

// lager en enkel sti fra start til mål
function computePath(startTile, endTile) {
    const path = [];
    let x = startTile.gridX, z = startTile.gridZ;
    const ex = endTile.gridX, ez = endTile.gridZ;

    while (x !== ex || z !== ez) {
        const dx = ex - x, dz = ez - z;
        let stepX = 0, stepZ = 0;
        if (dx && dz) {
            if (Math.random() < 0.5) stepX = dx > 0 ? 1 : -1;
            else                     stepZ = dz > 0 ? 1 : -1;
        } else if (dx) {
            stepX = dx > 0 ? 1 : -1;
        } else if (dz) {
            stepZ = dz > 0 ? 1 : -1;
        }
        if (Math.random() < 0.1) {
            if (stepX !== 0) { stepZ = Math.random()<0.5?1:-1; stepX = 0; }
            else             { stepX = Math.random()<0.5?1:-1; stepZ = 0; }
        }
        x = THREE.MathUtils.clamp(x + stepX, 0, grid.length-1);
        z = THREE.MathUtils.clamp(z + stepZ, 0, grid[0].length-1);
        path.push({ x, z });
    }

    if (path.length > 1) path.pop();
    return path;
}

// finner det nærmeste tårnet fra en tile
function findClosestTowerTile(fromTile) {
    if (!fromTile) return null;
    const towers = grid.flat().filter(t => t.hasTower);
    if (!towers.length) return null;
    let best = null, md = Infinity;
    const fp = fromTile.model.position;
    for (const t of towers) {
        const d = t.model.position.distanceTo(fp);
        if (d < md) { md = d; best = t; }
    }
    return best;
}

// laserklasse: beveger seg mot mål
class Laser {
    constructor(origin, targetPos) {
        this.mesh      = loadedLaser.clone();
        this.mesh.position.copy(origin);
        this.targetPos = targetPos.clone();
        this.mesh.scale.set(0.05,0.05,0.05);
        scene.add(this.mesh);
    }
    update(dt) {
        const dir = this.targetPos.clone().sub(this.mesh.position).normalize();
        this.mesh.lookAt(this.targetPos);
        this.mesh.position.add(dir.multiplyScalar(50 * dt));
        return this.mesh.position.distanceTo(this.targetPos) < 0.5;
    }
}

// oppdaterer fiender og lasere
export function updateEnemies(delta) {
    // beveg laserne fremover
    for (let i = activeLasers.length - 1; i >= 0; i--) {
        if (activeLasers[i].update(delta)) {
            scene.remove(activeLasers[i].mesh);
            activeLasers.splice(i, 1);
        }
    }

    // hvis spiller ikke har tårn mens det er fiender, taper man
    const towerCount = grid.flat().filter(t => t.hasTower).length;
    if (remainingEnemies > 0 && towerCount === 0 && !roundEnded) {
        roundEnded = true;
        setRoundActive(false);
        lose();
        return;
    }

    const deadList = [];
    for (const enemy of spawnedEnemies.slice()) {
        // hvis målet (tårnet) er dødt, velg nytt
        if (enemy.targetTower && !enemy.targetTower.hasTower) {
            enemy.targetTower = null;
            enemy.state = 'seeking';
            enemy.path = [];
        }

        // finner nytt mål og ny sti hvis nødvendig
        if (!enemy.targetTower) {
            enemy.targetTower = findClosestTowerTile(enemy.currentTile);
            enemy.path = enemy.targetTower
                ? computePath(enemy.currentTile, enemy.targetTower)
                : [];
        }

        // får enemy til å beveger seg mot tårn
        if (enemy.state === 'seeking') {
            if (enemy.path.length > 0) {
                const next = enemy.path[0];
                const wp = grid[next.x][next.z].model.position;
                const dest = new THREE.Vector3(wp.x, enemy.mesh.position.y, wp.z);
                const dir = dest.clone().sub(enemy.mesh.position).normalize();
                enemy.mesh.position.add(dir.multiplyScalar(enemy.speed * delta));
                if (enemy.mesh.position.distanceTo(dest) < 0.1) {
                    enemy.currentTile = grid[next.x][next.z];
                    enemy.path.shift();
                }
            } else if (enemy.targetTower) {
                enemy.state = 'attacking';
            }
        }
        // fienden angriper tårn
        else {
            if (!enemy.targetTower) {
                enemy.state = 'seeking';
            } else {
                enemy.attackTimer += delta;
                if (enemy.attackTimer >= 1 / enemy.attackSpeed) {
                    enemy.attackTimer = 0;
                    const origin = enemy.mesh.position.clone();
                    const tp = enemy.targetTower.model.position.clone().add(new THREE.Vector3(0,1,0));
                    activeLasers.push(new Laser(origin, tp));
                    enemy.targetTower.tower.health -= enemy.damage;
                    if (enemy.targetTower.tower.health <= 0) {
                        scene.remove(enemy.targetTower.tower.model);
                        enemy.targetTower.hasTower = false;
                        enemy.targetTower.tower = null;
                    }
                }
            }
        }

        // hvis død legg i død lista
        if (enemy.health <= 0) deadList.push(enemy);
    }

    // Fjern døde fiender og gi gull
    for (const e of deadList) {
        scene.remove(e.mesh);
        const idx = spawnedEnemies.indexOf(e);
        if (idx !== -1) spawnedEnemies.splice(idx, 1);
        remainingEnemies--;
        addGold(10);
    }

    // hvis ingen fiender er igjen avslutter runden
    if (!roundEnded && spawnedEnemies.length === 0 && remainingEnemies === 0) {
        roundEnded = true;
        setRoundActive(false);
        window.dispatchEvent(new Event('roundEnded'));
    }
}

// nullstiller fiende dataen når ny runde starter
export function resetRoundCounts() {
    spawnedEnemies.length = 0;
    activeLasers.length   = 0;
    remainingEnemies      = 0;
    roundEnded            = false;
}

// hvis man går ut av spillet og kommer tilbake
// resettes fiendenes mål og sti
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
        for (const e of spawnedEnemies) {
            e.state = 'seeking';
            e.targetTower = null;
            e.path = [];
        }
    }
});