// map.js
import * as THREE from 'three';
import { scene } from './init.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// lager variabler
const MAP_SIZE = 50; // størrelse på kartet i tiles
const TILE_SIZE = 8;
const WATER_LOCATIONS = [];
const WATER_POOLS = 0; // hvor mange dammer som skal genereres
const WATER_RADIUS = 4; // radius for dammene
const BIOME_PROBABILITIES = { // sjanser for hver type tile
    forest: 10,
    rock: 10,
    plains: 80
};

const loader = new GLTFLoader();
const tileModelPaths = {
    plains: '/models/tile.glb',
    rock: '/models/tile-rock.glb',
    forest: '/models/tile-tree-double.glb',
    water: '/models/ground_riverOpen.glb',
};

const tileModels = {};
const scaleFactor = 8;

// laster inn modeller for alle typer tiles
export function loadTileModels() {
    const promises = Object.entries(tileModelPaths).map(([tileType, path]) => {
        return new Promise((resolve, reject) => {
            loader.load(path, (gltf) => {
                tileModels[tileType] = gltf.scene;
                resolve();
            }, undefined, (error) => {
                console.error(`feil ved lasting av modell for ${tileType}:`, error);
                reject(error);
            });
        });
    });
    return Promise.all(promises);
}

// velger et random sted for dammer
function generateWaterLocations() {
    for (let i = 0; i < WATER_POOLS; i++) {
        WATER_LOCATIONS.push({
            x: Math.floor(Math.random() * MAP_SIZE - MAP_SIZE / 2),
            z: Math.floor(Math.random() * MAP_SIZE - MAP_SIZE / 2)
        });
    }
}

const grid = [];
const mapOffset = (MAP_SIZE * TILE_SIZE) / 2;

// bestemmer hvilken type tiles som skal plasseres hvor
function generateTileType(x, z) {
    // sjekker avstand til alle vannlokasjoner
    for (const location of WATER_LOCATIONS) {
        const distanceSquared =
            Math.pow(x - location.x, 2) +
            Math.pow(z - location.z, 2);
        const radiusSquared = WATER_RADIUS * WATER_RADIUS;

        if (distanceSquared <= radiusSquared) return 'water';
        if (distanceSquared <= Math.pow(WATER_RADIUS + 3, 2)) {
            const waterChance = (WATER_RADIUS + 3 - Math.sqrt(distanceSquared)) / 3;
            if (Math.random() < waterChance) return 'water';
        }
    }

    // justerer sannsynligheter basert på tiles
    const neighbors = getNeighbors(x, z);
    let adjustedProbabilities = { ...BIOME_PROBABILITIES };

    neighbors.forEach(neighbor => {
        if (neighbor.type === 'rock') {
            adjustedProbabilities.rock += 20; // øker sannsynlighet for stein
        } else if (neighbor.type === 'forest') {
            adjustedProbabilities.forest += 10; // øker sannsynlighet for skog
        }
    });

    // normaliserer sannsynlighetene
    const totalProbability = Object.values(adjustedProbabilities).reduce((sum, prob) => sum + prob, 0);
    for (const type in adjustedProbabilities) {
        adjustedProbabilities[type] = (adjustedProbabilities[type] / totalProbability) * 100;
    }

    // velger tiletype basert på sannsynligheter
    const rand = Math.random() * 100;
    let cumulative = 0;
    for (const [type, prob] of Object.entries(adjustedProbabilities)) {
        cumulative += prob;
        if (rand <= cumulative) return type;
    }
    return 'plains';
}

// henter nabotiles for posisjon
function getNeighbors(x, z) {
    const neighbors = [];
    const offsets = [
        [-1, 0], [1, 0], [0, -1], [0, 1],
        [-1, -1], [-1, 1], [1, -1], [1, 1]
    ];

    offsets.forEach(([dx, dz]) => {
        const nx = x + dx;
        const nz = z + dz;
        if (grid[nx] && grid[nx][nz]) {
            neighbors.push(grid[nx][nz]);
        }
    });

    return neighbors;
}

// genererer hele kartet linje for linje
export function generateMapLineByLine() {
    generateWaterLocations();

    const gridSize = MAP_SIZE;
    const offset = Math.floor(MAP_SIZE / 2);

    for (let i = 0; i < gridSize; i++) {
        grid[i] = [];
        for (let j = 0; j < gridSize; j++) {
            const worldX = i - offset;
            const worldZ = j - offset;

            const tileType = generateTileType(worldX, worldZ);
            let baseModel = tileModels[tileType] || tileModels['plains'];

            if (tileType === 'water') {
                baseModel = tileModels['water'] || tileModels['plains'];
            }

            if (!baseModel) continue;

            const tileClone = baseModel.clone(true);
            tileClone.scale.set(scaleFactor, scaleFactor, scaleFactor);
            tileClone.position.set(
                worldX * TILE_SIZE + TILE_SIZE / 2,
                tileType === 'water' ? 2 : 0,
                worldZ * TILE_SIZE + TILE_SIZE / 2
            );

            grid[i][j] = {
                type: tileType,
                model: tileClone,
                walkable: !['water', 'rock'].includes(tileType),
                buildable: tileType === 'plains',
                gridX: i,
                gridZ: j,
                worldX: worldX,
                worldZ: worldZ
            };

            scene.add(tileClone);
        }
    }
}

export { TILE_SIZE, mapOffset, grid };
