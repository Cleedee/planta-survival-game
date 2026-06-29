// ============================================
// 🌱 PLANTA VIVA - Jogo de Sobrevivência Vegetal
// ============================================

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Configurações do jogo
const GROUND_Y = 250; // Nível do solo
const CENTER_X = canvas.width / 2;

// Estado do jogo
let gameState = {
    day: 1,
    time: 0,
    isDay: true,
    water: 100,
    energy: 100,
    health: 100,
    plantType: 'flower',
    isPlaying: true,
    messages: [],
    defenses: {
        thorns: false,
        toxin: false,
        thickBark: false,
        deepRoots: false
    }
};

// Estrutura da planta
let plant = {
    x: CENTER_X,
    y: GROUND_Y,
    roots: [],
    branches: [],
    leaves: [],
    flowers: [],
    toxinLevel: 0
};

// Água subterrânea
let waterSources = [];
let hoveredWater = null;
let rootGuideActive = false;

function generateWaterSources() {
    waterSources = [];
    for (let i = 0; i < 15; i++) {
        waterSources.push({
            x: Math.random() * canvas.width,
            y: GROUND_Y + 50 + Math.random() * (canvas.height - GROUND_Y - 70),
            radius: 15 + Math.random() * 25,
            amount: 0.3 + Math.random() * 0.7,
            active: true,
            discovered: false,
            pulsePhase: Math.random() * Math.PI * 2
        });
    }
}

// Pragas e ameaças
let pests = [];
let pestTimer = 0;
let hostilePlants = [];
let hostilePlantTimer = 0;

// Partículas
let particles = [];

// Eventos climáticos
let weatherEvent = null;
let eventTimer = 0;

// Nuvens
let clouds = [];
for (let i = 0; i < 5; i++) {
    clouds.push({
        x: Math.random() * canvas.width,
        y: 30 + Math.random() * 80,
        size: 40 + Math.random() * 40,
        speed: 0.2 + Math.random() * 0.3
    });
}

// Inicializar
generateWaterSources();
initPlant();

function initPlant() {
    plant.roots = [{
        x: CENTER_X,
        y: GROUND_Y,
        angle: Math.PI / 2,
        length: 30,
        maxLength: 30,
        age: 0
    }];
    
    plant.branches = [{
        x: CENTER_X,
        y: GROUND_Y,
        angle: -Math.PI / 2,
        length: 20,
        maxLength: 20,
        age: 0
    }];
    
    plant.leaves = [];
    plant.flowers = [];
    plant.toxinLevel = 0;
}

// Seleção de planta
document.querySelectorAll('.seed-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.seed-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        gameState.plantType = btn.dataset.plant;
        resetGame();
    });
});

// Input do jogador - Click
canvas.addEventListener('click', (e) => {
    if (!gameState.isPlaying) return;
    
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Verificar clique em planta ameaçadora
    let clickedHostile = null;
    hostilePlants.forEach(hostile => {
        const dist = Math.hypot(x - hostile.x, y - hostile.y);
        if (dist < 60 && hostile.growth > 0.3) {
            clickedHostile = hostile;
        }
    });
    
    if (clickedHostile) {
        removeHostilePlant(clickedHostile);
    } else if (y > GROUND_Y + 10) {
        // Solo - crescer raiz
        growRoot(x, y);
        discoverNearbyWater(x, y);
    } else if (y < GROUND_Y - 10) {
        // Céu - crescer galho
        growBranch(x, y);
    }
});

// Input do jogador - Mouse move
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    hoveredWater = null;
    rootGuideActive = y > GROUND_Y;
    
    if (y > GROUND_Y) {
        waterSources.forEach(source => {
            if (!source.active) return;
            const dist = Math.hypot(x - source.x, y - source.y);
            if (dist < source.radius + 30) {
                hoveredWater = source;
                source.discovered = true;
            }
        });
    }
});

// Input do jogador - Teclado
document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && gameState.isPlaying) {
        e.preventDefault();
        photosynthesis();
    }
});

// ============================================
// 🌱 FUNÇÕES DA PLANTA
// ============================================

function discoverNearbyWater(x, y) {
    waterSources.forEach(source => {
        if (!source.active || source.discovered) return;
        const dist = Math.hypot(x - source.x, y - source.y);
        if (dist < source.radius + 50) {
            source.discovered = true;
            showMessage('💧 Água detectada próxima!');
            createParticles(source.x, source.y, '#3b82f6', 10);
        }
    });
}

function growRoot(targetX, targetY) {
    if (gameState.energy < 5) {
        showMessage('⚡ Sem energia para crescer raízes!');
        return;
    }
    
    // Encontrar raiz mais próxima ao clique
    let closestRoot = plant.roots[0];
    let minDist = Infinity;
    
    plant.roots.forEach(root => {
        const endX = root.x + Math.cos(root.angle) * root.length;
        const endY = root.y + Math.sin(root.angle) * root.length;
        const dist = Math.hypot(targetX - endX, targetY - endY);
        if (dist < minDist) {
            minDist = dist;
            closestRoot = root;
        }
    });
    
    const endX = closestRoot.x + Math.cos(closestRoot.angle) * closestRoot.length;
    const endY = closestRoot.y + Math.sin(closestRoot.angle) * closestRoot.length;
    
    // Calcular ângulo
    let angle = Math.atan2(targetY - endY, targetX - endX);
    let maxLength = 40 + Math.random() * 30;
    let bonusMsg = '';
    
    // Se mouse está sobre água, direcionar para lá
    if (hoveredWater && hoveredWater.active) {
        const waterAngle = Math.atan2(hoveredWater.y - endY, hoveredWater.x - endX);
        angle = angle * 0.3 + waterAngle * 0.7;
        maxLength *= 1.3;
        bonusMsg = ' → Direcionado para água!';
    } else {
        // Verificar se destino está perto de água
        waterSources.forEach(source => {
            if (!source.active) return;
            const distToWater = Math.hypot(targetX - source.x, targetY - source.y);
            if (distToWater < source.radius + 20) {
                maxLength *= 1.5;
                bonusMsg = ' → Água detectada!';
            }
        });
    }
    
    plant.roots.push({
        x: endX,
        y: endY,
        angle: angle,
        length: 0,
        maxLength: maxLength,
        age: 0,
        seekingWater: hoveredWater !== null
    });
    
    gameState.energy -= 3;
    createParticles(endX, endY, '#8B4513', 5);
    
    if (bonusMsg) {
        showMessage('🌱 Raiz crescendo' + bonusMsg);
    }
}

function growBranch(targetX, targetY) {
    if (gameState.energy < 5) {
        showMessage('⚡ Sem energia para crescer galhos!');
        return;
    }
    
    // Encontrar galho mais próximo
    let closestBranch = plant.branches[0];
    let minDist = Infinity;
    
    plant.branches.forEach(branch => {
        const endX = branch.x + Math.cos(branch.angle) * branch.length;
        const endY = branch.y + Math.sin(branch.angle) * branch.length;
        const dist = Math.hypot(targetX - endX, targetY - endY);
        if (dist < minDist) {
            minDist = dist;
            closestBranch = branch;
        }
    });
    
    const endX = closestBranch.x + Math.cos(closestBranch.angle) * closestBranch.length;
    const endY = closestBranch.y + Math.sin(closestBranch.angle) * closestBranch.length;
    const angle = Math.atan2(targetY - endY, targetX - endX);
    
    plant.branches.push({
        x: endX,
        y: endY,
        angle: angle,
        length: 0,
        maxLength: 35 + Math.random() * 25,
        leaves: [],
        age: 0
    });
    
    gameState.energy -= 3;
    createParticles(endX, endY, '#228B22', 5);
}

function photosynthesis() {
    if (!gameState.isDay) {
        showMessage('🌙 Não há luz solar à noite!');
        return;
    }
    
    if (gameState.water < 10) {
        showMessage('💧 Precisa de água para fotossíntese!');
        return;
    }
    
    const branchCount = plant.branches.length;
    const leafCount = plant.leaves.length;
    const efficiency = Math.min(1, (branchCount + leafCount * 2) / 50);
    
    const energyGain = 5 + efficiency * 15;
    const waterCost = 8 + efficiency * 5;
    
    gameState.energy = Math.min(100, gameState.energy + energyGain);
    gameState.water -= waterCost;
    
    createParticles(plant.x, plant.y - 50, '#facc15', 15);
    showMessage(`☀️ Fotossíntese! +${Math.round(energyGain)}⚡ -${Math.round(waterCost)}💧`);
}

// ============================================
// 🛡️ SISTEMA DE DEFESAS
// ============================================

function upgradeDefense(type) {
    if (gameState.defenses[type]) {
        showMessage('✅ Defesa já desbloqueada!');
        return;
    }
    
    const costs = {
        thorns: 25,
        toxin: 30,
        thickBark: 20,
        deepRoots: 25
    };
    
    if (gameState.energy < costs[type]) {
        showMessage(`⚡ Precisa de ${costs[type]} energia!`);
        return;
    }
    
    gameState.energy -= costs[type];
    gameState.defenses[type] = true;
    
    const messages = {
        thorns: '🌵 Espinhos crescendo! Pragas receberão dano!',
        toxin: '☠️ Toxinas ativadas! Invasores enfraquecem!',
        thickBark: '🪵 Casca grossa! Parasitas bloqueados!',
        deepRoots: '🌊 Raízes profundas! Mais água, resiste à seca!'
    };
    showMessage(messages[type]);
    
    createParticles(plant.x, plant.y, '#facc15', 15);
    updateDefenseButtons();
}

function updateDefenseButtons() {
    const btnMap = {
        thorns: 'btnThorns',
        toxin: 'btnToxin',
        thickBark: 'btnBark',
        deepRoots: 'btnDeepRoots'
    };
    const icons = { thorns: '🌵', toxin: '☠️', thickBark: '🪵', deepRoots: '🌊' };
    const names = { thorns: 'Espinhos', toxin: 'Toxinas', thickBark: 'Casca Grossa', deepRoots: 'Raízes Profundas' };
    
    Object.keys(btnMap).forEach(type => {
        const btn = document.getElementById(btnMap[type]);
        if (btn && gameState.defenses[type]) {
            btn.disabled = true;
            btn.classList.add('purchased');
            btn.innerHTML = `${icons[type]} ${names[type]} ✅<small>Ativado!</small>`;
        }
    });
}

function removeHostilePlant(hostile) {
    let cost = 10;
    if (gameState.defenses.toxin) cost -= 3;
    if (gameState.defenses.thickBark) cost -= 2;
    cost = Math.max(3, cost);
    
    if (gameState.energy < cost) {
        showMessage(`⚡ Precisa de ${Math.round(cost)} energia!`);
        return;
    }
    
    const index = hostilePlants.indexOf(hostile);
    if (index > -1) {
        hostilePlants.splice(index, 1);
        gameState.energy -= cost;
        
        createParticles(hostile.x, hostile.y, '#22c55e', 20);
        createParticles(hostile.x, hostile.y, '#facc15', 10);
        
        const messages = {
            weed: '🌿 Erva removida!',
            vine: '🌱 Trepadeira cortada!',
            parasite: '🪴 Parasita eliminado!',
            tree: '🌳 Árvore removida!'
        };
        showMessage(messages[hostile.type] + ` -${Math.round(cost)}⚡`);
    }
}

// ============================================
// 🐛 AMEAÇAS
// ============================================

function spawnPest() {
    pests.push({
        x: Math.random() < 0.5 ? 0 : canvas.width,
        y: GROUND_Y - 50,
        size: 8 + Math.random() * 5,
        age: 0,
        health: 100
    });
    showMessage('🐛 Pragas avistadas!');
}

function spawnHostilePlant() {
    const types = ['weed', 'vine', 'parasite', 'tree'];
    const type = types[Math.floor(Math.random() * types.length)];
    
    hostilePlants.push({
        x: 100 + Math.random() * (canvas.width - 200),
        y: GROUND_Y,
        type: type,
        age: 0,
        growth: 0,
        growthTime: 200 + Math.random() * 200,
        rootRange: 60 + Math.random() * 40,
        drainRate: 0.02 + Math.random() * 0.03,
        shadeRadius: 40 + Math.random() * 30
    });
    
    const messages = {
        weed: '🌿 Invasora crescendo! Compete por nutrientes!',
        vine: '🌱 Trepadeira se aproxima! Pode sufocar!',
        parasite: '🪴 Parasita detectado! Drena recursos!',
        tree: '🌳 Árvore vizinha! Bloqueará luz!'
    };
    showMessage(messages[type]);
}

function createParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x: x,
            y: y,
            vx: (Math.random() - 0.5) * 4,
            vy: (Math.random() - 0.5) * 4,
            life: 1,
            color: color,
            size: 3 + Math.random() * 3
        });
    }
}

function showMessage(text) {
    const msg = document.createElement('div');
    msg.className = 'message';
    msg.textContent = text;
    document.body.appendChild(msg);
    setTimeout(() => msg.remove(), 3000);
}

// ============================================
// 🔄 ATUALIZAÇÃO DO JOGO
// ============================================

function updateGame() {
    if (!gameState.isPlaying) return;
    
    // Ciclo dia/noite
    gameState.time += 0.15;
    if (gameState.time >= 100) {
        gameState.time = 0;
        gameState.day++;
        document.getElementById('dayCount').textContent = gameState.day;
        triggerDailyEvent();
    }
    gameState.isDay = gameState.time < 60 || gameState.time > 90;
    
    // Atualizar raízes
    plant.roots.forEach(root => {
        root.age++;
        if (root.length < root.maxLength) {
            root.length += 0.3;
        }
        
        // Absorver água
        waterSources.forEach(source => {
            if (!source.active) return;
            const endX = root.x + Math.cos(root.angle) * root.length;
            const endY = root.y + Math.sin(root.angle) * root.length;
            const dist = Math.hypot(endX - source.x, endY - source.y);
            
            if (dist < source.radius) {
                let absorption = 0.1 * source.amount;
                if (gameState.defenses.deepRoots) absorption *= 1.5;
                
                gameState.water = Math.min(100, gameState.water + absorption * 0.5);
                source.amount -= 0.001;
                if (source.amount <= 0) source.active = false;
                
                if (Math.random() < 0.1) {
                    createParticles(source.x, source.y, '#3b82f6', 2);
                }
            }
        });
    });
    
    // Atualizar galhos
    plant.branches.forEach(branch => {
        branch.age++;
        if (branch.length < branch.maxLength) {
            branch.length += 0.25;
        }
        
        // Adicionar folhas
        if (branch.length > 20 && Math.random() < 0.01 && branch.leaves.length < 8) {
            const leafX = branch.x + Math.cos(branch.angle) * branch.length * (0.5 + Math.random() * 0.5);
            const leafY = branch.y + Math.sin(branch.angle) * branch.length * (0.5 + Math.random() * 0.5);
            branch.leaves.push({
                x: leafX,
                y: leafY,
                size: 5 + Math.random() * 5,
                angle: Math.random() * Math.PI * 2
            });
            plant.leaves.push(branch.leaves[branch.leaves.length - 1]);
        }
        
        // Florescer
        if (gameState.plantType === 'flower' && branch.age > 200 && Math.random() < 0.005) {
            const flowerX = branch.x + Math.cos(branch.angle) * branch.length;
            const flowerY = branch.y + Math.sin(branch.angle) * branch.length;
            plant.flowers.push({
                x: flowerX,
                y: flowerY,
                size: 8 + Math.random() * 5,
                color: ['#ff6b9d', '#c44569', '#f8b500', '#ff6348'][Math.floor(Math.random() * 4)],
                age: 0
            });
        }
    });
    
    // Atualizar nuvens
    clouds.forEach(cloud => {
        cloud.x += cloud.speed;
        if (cloud.x > canvas.width + cloud.size) {
            cloud.x = -cloud.size;
        }
    });
    
    // Pragas
    pestTimer++;
    if (pestTimer > 500 && Math.random() < 0.01 && pests.length < 3) {
        spawnPest();
        pestTimer = 0;
    }
    
    pests.forEach((pest, index) => {
        // Efeito dos espinhos
        if (gameState.defenses.thorns) {
            const dist = Math.hypot(pest.x - plant.x, pest.y - plant.y);
            if (dist < 80) {
                pest.health -= 2;
                createParticles(pest.x, pest.y, '#ef4444', 2);
                if (pest.health <= 0) {
                    pests.splice(index, 1);
                    showMessage('🌵 Espinho eliminou praga!');
                    return;
                }
            }
        }
        
        // Efeito das toxinas
        if (gameState.defenses.toxin && plant.toxinLevel > 30) {
            const dist = Math.hypot(pest.x - plant.x, pest.y - plant.y);
            if (dist < 100) {
                pest.x += (pest.x - plant.x) * 0.1;
                pest.y += (pest.y - plant.y) * 0.05;
            }
        }
        
        // Movimento da praga
        const targetLeaf = plant.leaves[Math.floor(Math.random() * plant.leaves.length)];
        if (targetLeaf && !gameState.defenses.toxin) {
            pest.x += (targetLeaf.x - pest.x) * 0.02;
            pest.y += (targetLeaf.y - pest.y) * 0.02;
        }
        
        // Dano às folhas
        let damageChance = 0.01;
        if (gameState.defenses.thickBark) damageChance *= 0.3;
        
        if (Math.random() < damageChance && plant.leaves.length > 0) {
            const leafIndex = Math.floor(Math.random() * plant.leaves.length);
            plant.leaves.splice(leafIndex, 1);
            gameState.health -= gameState.defenses.thickBark ? 1 : 2;
            createParticles(pest.x, pest.y, '#ef4444', 5);
        }
        
        pest.age++;
        if (pest.age > 300) {
            pests.splice(index, 1);
        }
    });
    
    // Plantas ameaçadoras
    hostilePlantTimer++;
    if (hostilePlantTimer > 800 && Math.random() < 0.008 && hostilePlants.length < 4) {
        spawnHostilePlant();
        hostilePlantTimer = 0;
    }
    
    hostilePlants.forEach((hostile) => {
        hostile.age++;
        hostile.growth = Math.min(1, hostile.age / hostile.growthTime);
        
        if (hostile.growth > 0.3) {
            // Competição por água
            waterSources.forEach(source => {
                const dist = Math.hypot(hostile.x - source.x, hostile.y - source.y);
                if (dist < hostile.rootRange * hostile.growth) {
                    source.amount -= hostile.drainRate;
                    if (source.amount < 0) source.amount = 0;
                }
            });
            
            // Sombra
            if (hostile.type === 'vine' || hostile.type === 'tree') {
                const shadeRadius = hostile.shadeRadius * hostile.growth;
                plant.leaves.forEach(leaf => {
                    const dist = Math.hypot(hostile.x - leaf.x, (GROUND_Y - 80) - leaf.y);
                    if (dist < shadeRadius) {
                        gameState.energy -= 0.05;
                        gameState.health -= 0.02;
                    }
                });
            }
            
            // Alelopatia
            if (hostile.type === 'weed' && hostile.growth > 0.6) {
                const dist = Math.hypot(hostile.x - plant.x, hostile.y - plant.y);
                if (dist < 150) {
                    let toxDamage = 0.03;
                    if (gameState.defenses.toxin) toxDamage *= 0.2;
                    gameState.health -= toxDamage;
                }
            }
            
            // Parasita
            if (hostile.type === 'parasite' && hostile.growth > 0.5) {
                const dist = Math.hypot(hostile.x - plant.x, hostile.y - plant.y);
                if (dist < 80) {
                    let drainMod = 1;
                    if (gameState.defenses.thickBark) drainMod *= 0.2;
                    gameState.water -= 0.08 * drainMod;
                    gameState.energy -= 0.05 * drainMod;
                    gameState.health -= 0.02 * drainMod;
                }
            }
        }
    });
    
    // Toxinas da planta
    if (gameState.defenses.toxin) {
        plant.toxinLevel = Math.min(100, plant.toxinLevel + 0.1);
    }
    
    // Raízes profundas regeneram água
    if (gameState.defenses.deepRoots) {
        waterSources.forEach(source => {
            source.amount = Math.min(1, source.amount + 0.0005);
        });
    }
    
    // Atualizar partículas
    particles.forEach((p, index) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.02;
        p.vy += 0.1;
        if (p.life <= 0) {
            particles.splice(index, 1);
        }
    });
    
    // Consumo e regeneração
    const plantSize = plant.branches.length + plant.leaves.length;
    gameState.water -= 0.02 + plantSize * 0.001;
    
    let energyRegen = 0.03;
    if (gameState.isDay) energyRegen = 0.06;
    gameState.energy = Math.min(100, gameState.energy + energyRegen);
    
    // Evento climático
    if (weatherEvent) {
        eventTimer++;
        if (weatherEvent === 'rain') {
            gameState.water = Math.min(100, gameState.water + 0.3);
            if (Math.random() < 0.1) {
                createParticles(Math.random() * canvas.width, 0, '#60a5fa', 1);
            }
        } else if (weatherEvent === 'drought') {
            let droughtDamage = 0.15;
            if (gameState.defenses.deepRoots) droughtDamage *= 0.3;
            gameState.water -= droughtDamage;
        }
        if (eventTimer > 300) {
            weatherEvent = null;
            eventTimer = 0;
        }
    }
    
    // Verificar morte
    if (gameState.health <= 0 || gameState.water <= 0) {
        gameOver('💀 Sua planta não sobreviveu...');
    } else if (gameState.energy <= 0) {
        gameState.health -= 0.5;
    }
    
    // Cura
    if (gameState.water > 50 && gameState.energy > 30) {
        gameState.health = Math.min(100, gameState.health + 0.05);
    }
    
    // Vitória
    if (plant.flowers.length >= 5 && gameState.day >= 10) {
        gameOver('🌸 Parabéns! Sua planta floresceu!');
    }
    
    updateUI();
}

function triggerDailyEvent() {
    const rand = Math.random();
    if (rand < 0.3) {
        weatherEvent = 'rain';
        eventTimer = 0;
        showMessage('🌧️ Está chovendo!');
    } else if (rand < 0.5) {
        weatherEvent = 'drought';
        eventTimer = 0;
        showMessage('☀️ Seca! Cuidado com a água!');
    }
}

function gameOver(message) {
    gameState.isPlaying = false;
    showMessage(message);
    setTimeout(() => {
        if (confirm(message + '\n\nDeseja jogar novamente?')) {
            resetGame();
        }
    }, 1000);
}

function resetGame() {
    gameState = {
        day: 1,
        time: 0,
        isDay: true,
        water: 100,
        energy: 100,
        health: 100,
        plantType: gameState.plantType,
        isPlaying: true,
        messages: [],
        defenses: {
            thorns: false,
            toxin: false,
            thickBark: false,
            deepRoots: false
        }
    };
    
    pests = [];
    hostilePlants = [];
    particles = [];
    hoveredWater = null;
    rootGuideActive = false;
    generateWaterSources();
    initPlant();
    
    document.getElementById('dayCount').textContent = 1;
    updateDefenseButtons();
}

function updateUI() {
    document.getElementById('waterBar').style.width = `${gameState.water}%`;
    document.getElementById('energyBar').style.width = `${gameState.energy}%`;
    document.getElementById('healthBar').style.width = `${gameState.health}%`;
    
    document.getElementById('waterValue').textContent = `${Math.round(gameState.water)}%`;
    document.getElementById('energyValue').textContent = `${Math.round(gameState.energy)}%`;
    document.getElementById('healthValue').textContent = `${Math.round(gameState.health)}%`;
    
    const waterBar = document.getElementById('waterBar');
    const energyBar = document.getElementById('energyBar');
    const healthBar = document.getElementById('healthBar');
    
    waterBar.style.background = gameState.water < 30 ? 'linear-gradient(90deg, #ef4444, #f87171)' : '';
    energyBar.style.background = gameState.energy < 30 ? 'linear-gradient(90deg, #ef4444, #f87171)' : '';
    healthBar.style.background = gameState.health < 30 ? 'linear-gradient(90deg, #ef4444, #f87171)' : '';
}

// ============================================
// 🎨 DESENHO
// ============================================

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Céu
    const skyGradient = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    if (gameState.isDay) {
        skyGradient.addColorStop(0, '#87CEEB');
        skyGradient.addColorStop(1, '#E0F6FF');
    } else {
        skyGradient.addColorStop(0, '#0f172a');
        skyGradient.addColorStop(1, '#1e293b');
    }
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, canvas.width, GROUND_Y);
    
    // Sol/Lua
    const celestialX = 100 + (gameState.time / 100) * (canvas.width - 200);
    const celestialY = 50 + Math.sin(gameState.time / 100 * Math.PI) * 30;
    ctx.beginPath();
    ctx.arc(celestialX, celestialY, 30, 0, Math.PI * 2);
    ctx.fillStyle = gameState.isDay ? '#facc15' : '#e2e8f0';
    ctx.shadowColor = gameState.isDay ? '#facc15' : '#e2e8f0';
    ctx.shadowBlur = 30;
    ctx.fill();
    ctx.shadowBlur = 0;
    
    // Nuvens
    clouds.forEach(cloud => {
        ctx.fillStyle = gameState.isDay ? 'rgba(255, 255, 255, 0.8)' : 'rgba(100, 100, 120, 0.5)';
        ctx.beginPath();
        ctx.arc(cloud.x, cloud.y, cloud.size * 0.5, 0, Math.PI * 2);
        ctx.arc(cloud.x + cloud.size * 0.3, cloud.y - 5, cloud.size * 0.4, 0, Math.PI * 2);
        ctx.arc(cloud.x - cloud.size * 0.3, cloud.y, cloud.size * 0.35, 0, Math.PI * 2);
        ctx.fill();
    });
    
    // Chuva
    if (weatherEvent === 'rain') {
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = 2;
        for (let i = 0; i < 50; i++) {
            const x = Math.random() * canvas.width;
            const y = Math.random() * GROUND_Y;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - 5, y + 15);
            ctx.stroke();
        }
    }
    
    // Solo
    const groundGradient = ctx.createLinearGradient(0, GROUND_Y, 0, canvas.height);
    groundGradient.addColorStop(0, '#8B4513');
    groundGradient.addColorStop(0.3, '#654321');
    groundGradient.addColorStop(1, '#3d2914');
    ctx.fillStyle = groundGradient;
    ctx.fillRect(0, GROUND_Y, canvas.width, canvas.height - GROUND_Y);
    
    // Grama
    ctx.fillStyle = '#228B22';
    ctx.fillRect(0, GROUND_Y - 5, canvas.width, 10);
    
    // Água subterrânea
    waterSources.forEach(source => {
        if (!source.active) return;
        
        source.pulsePhase += 0.03;
        const pulse = Math.sin(source.pulsePhase) * 0.2 + 0.8;
        const alpha = source.discovered ? source.amount * 0.8 : source.amount * 0.15;
        const radiusMult = source.discovered ? pulse : 0.7;
        
        const gradient = ctx.createRadialGradient(
            source.x, source.y, 0,
            source.x, source.y, source.radius * radiusMult
        );
        gradient.addColorStop(0, `rgba(59, 130, 246, ${alpha})`);
        gradient.addColorStop(0.7, `rgba(59, 130, 246, ${alpha * 0.5})`);
        gradient.addColorStop(1, 'rgba(59, 130, 246, 0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(source.x, source.y, source.radius * radiusMult, 0, Math.PI * 2);
        ctx.fill();
        
        if (source.discovered && source.amount > 0.3) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.font = '12px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('💧', source.x, source.y + 4);
        }
    });
    
    // Guia de raiz
    if (rootGuideActive && hoveredWater) {
        ctx.strokeStyle = 'rgba(59, 130, 246, 0.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(plant.x, plant.y);
        ctx.lineTo(hoveredWater.x, hoveredWater.y);
        ctx.stroke();
        ctx.setLineDash([]);
        
        ctx.fillStyle = 'rgba(59, 130, 246, 0.8)';
        ctx.font = '14px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('💧 Clique para direcionar raiz!', hoveredWater.x, hoveredWater.y - hoveredWater.radius - 15);
    }
    
    // Raízes
    ctx.strokeStyle = '#8B4513';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    plant.roots.forEach(root => drawRoot(root));
    
    // Galhos
    ctx.strokeStyle = '#654321';
    ctx.lineWidth = 5;
    plant.branches.forEach(branch => drawBranch(branch));
    
    // Folhas
    plant.leaves.forEach(leaf => drawLeaf(leaf));
    
    // Espinhos
    if (gameState.defenses.thorns) {
        drawThorns();
    }
    
    // Efeito de toxinas
    if (gameState.defenses.toxin && plant.toxinLevel > 30) {
        ctx.fillStyle = `rgba(147, 51, 234, ${plant.toxinLevel / 500})`;
        ctx.beginPath();
        ctx.arc(plant.x, plant.y, 80, 0, Math.PI * 2);
        ctx.fill();
    }
    
    // Flores
    plant.flowers.forEach(flower => drawFlower(flower));
    
    // Plantas ameaçadoras
    hostilePlants.forEach(hostile => drawHostilePlant(hostile));
    
    // Pragas
    pests.forEach(pest => drawPest(pest));
    
    // Partículas
    particles.forEach(p => {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;
    
    // Instruções iniciais
    if (gameState.day === 1 && gameState.time < 30) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(CENTER_X - 180, GROUND_Y + 60, 360, 40);
        ctx.fillStyle = '#fff';
        ctx.font = '14px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('⬇️ Passe o mouse para sentir água, depois clique!', CENTER_X, GROUND_Y + 85);
        
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(CENTER_X - 150, GROUND_Y - 100, 300, 40);
        ctx.fillStyle = '#fff';
        ctx.fillText('⬆️ Clique aqui para crescer galhos', CENTER_X, GROUND_Y - 75);
    }
}

function drawRoot(root) {
    const endX = root.x + Math.cos(root.angle) * root.length;
    const endY = root.y + Math.sin(root.angle) * root.length;
    
    ctx.beginPath();
    ctx.moveTo(root.x, root.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
}

function drawBranch(branch) {
    const endX = branch.x + Math.cos(branch.angle) * branch.length;
    const endY = branch.y + Math.sin(branch.angle) * branch.length;
    
    ctx.beginPath();
    ctx.moveTo(branch.x, branch.y);
    ctx.lineTo(endX, endY);
    ctx.stroke();
}

function drawLeaf(leaf) {
    ctx.save();
    ctx.translate(leaf.x, leaf.y);
    ctx.rotate(leaf.angle);
    
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, leaf.size);
    gradient.addColorStop(0, '#22c55e');
    gradient.addColorStop(1, '#16a34a');
    
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(0, 0, leaf.size, leaf.size * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.restore();
    leaf.angle += Math.sin(Date.now() / 500 + leaf.x) * 0.01;
}

function drawThorns() {
    ctx.fillStyle = '#92400e';
    
    plant.branches.forEach(branch => {
        for (let i = 0.3; i < 1; i += 0.2) {
            const x = branch.x + Math.cos(branch.angle) * branch.length * i;
            const y = branch.y + Math.sin(branch.angle) * branch.length * i;
            
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - 8, y - 5);
            ctx.lineTo(x - 2, y - 2);
            ctx.fill();
            
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + 8, y - 5);
            ctx.lineTo(x + 2, y - 2);
            ctx.fill();
        }
    });
}

function drawFlower(flower) {
    flower.age++;
    
    ctx.save();
    ctx.translate(flower.x, flower.y);
    
    const petalCount = 6;
    for (let i = 0; i < petalCount; i++) {
        const angle = (i / petalCount) * Math.PI * 2 + flower.age * 0.01;
        ctx.fillStyle = flower.color;
        ctx.beginPath();
        ctx.ellipse(
            Math.cos(angle) * flower.size * 0.5,
            Math.sin(angle) * flower.size * 0.5,
            flower.size * 0.4,
            flower.size * 0.2,
            angle,
            0,
            Math.PI * 2
        );
        ctx.fill();
    }
    
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, 0, flower.size * 0.3, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.restore();
}

function drawHostilePlant(hostile) {
    ctx.save();
    ctx.translate(hostile.x, hostile.y);
    
    const g = hostile.growth;
    
    if (hostile.type === 'weed') {
        ctx.strokeStyle = '#5d8a3c';
        ctx.lineWidth = 3;
        for (let i = 0; i < 5; i++) {
            const angle = -Math.PI/2 + (i - 2) * 0.3;
            const len = 40 * g + Math.sin(Date.now()/300 + i) * 5;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(angle) * len, Math.sin(angle) * len);
            ctx.stroke();
            
            ctx.fillStyle = '#7cb342';
            ctx.beginPath();
            ctx.ellipse(Math.cos(angle) * len * 0.7, Math.sin(angle) * len * 0.7, 8 * g, 4 * g, angle, 0, Math.PI * 2);
            ctx.fill();
        }
        if (g > 0.6) {
            ctx.fillStyle = 'rgba(139, 69, 19, 0.15)';
            ctx.beginPath();
            ctx.arc(0, 0, 70, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (hostile.type === 'vine') {
        ctx.strokeStyle = '#2e7d32';
        ctx.lineWidth = 4 + g * 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (let i = 0; i < 10; i++) {
            const t = i / 9;
            ctx.lineTo(Math.sin(t * 4 + Date.now()/500) * 30 * g, -t * 120 * g);
        }
        ctx.stroke();
        
        ctx.fillStyle = '#388e3c';
        for (let i = 0; i < 6; i++) {
            const t = 0.2 + i * 0.12;
            const x = Math.sin(t * 4) * 25 * g;
            const y = -t * 120 * g;
            ctx.beginPath();
            ctx.ellipse(x + 12, y, 10 * g, 6 * g, 0.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(x - 12, y, 10 * g, 6 * g, -0.5, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (hostile.type === 'parasite') {
        ctx.fillStyle = '#8b4513';
        ctx.beginPath();
        ctx.arc(0, -20 * g, 15 * g, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.strokeStyle = '#dc143c';
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const len = 30 * g + Math.sin(Date.now()/200 + i) * 10;
            ctx.beginPath();
            ctx.moveTo(0, -20 * g);
            for (let j = 0; j < 5; j++) {
                const t = j / 4;
                ctx.lineTo(Math.cos(angle) * len * t + Math.sin(t * 6) * 5, -20 * g + Math.sin(angle) * len * t);
            }
            ctx.stroke();
        }
        
        ctx.fillStyle = 'rgba(220, 20, 60, 0.2)';
        ctx.beginPath();
        ctx.arc(0, -20 * g, 40 * g, 0, Math.PI * 2);
        ctx.fill();
    } else if (hostile.type === 'tree') {
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(-8 * g, -100 * g, 16 * g, 100 * g);
        
        ctx.fillStyle = '#1b5e20';
        ctx.beginPath();
        ctx.arc(0, -110 * g, 50 * g, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#2e7d32';
        ctx.beginPath();
        ctx.arc(-20 * g, -90 * g, 35 * g, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(25 * g, -95 * g, 30 * g, 0, Math.PI * 2);
        ctx.fill();
        
        if (g > 0.5) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
            ctx.beginPath();
            ctx.ellipse(0, 10, hostile.shadeRadius * g, 20, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    ctx.restore();
}

function drawPest(pest) {
    ctx.save();
    ctx.translate(pest.x, pest.y);
    
    ctx.fillStyle = '#7c3aed';
    ctx.beginPath();
    ctx.ellipse(0, 0, pest.size, pest.size * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = 'rgba(200, 200, 255, 0.5)';
    ctx.beginPath();
    ctx.ellipse(-pest.size * 0.3, -pest.size * 0.5, pest.size * 0.4, pest.size * 0.6, -0.3, 0, Math.PI * 2);
    ctx.ellipse(pest.size * 0.3, -pest.size * 0.5, pest.size * 0.4, pest.size * 0.6, 0.3, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-pest.size * 0.2, -pest.size * 0.1, 2, 0, Math.PI * 2);
    ctx.arc(pest.size * 0.2, -pest.size * 0.1, 2, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.restore();
}

// ============================================
// 🎮 LOOP PRINCIPAL
// ============================================

function gameLoop() {
    updateGame();
    draw();
    requestAnimationFrame(gameLoop);
}

gameLoop();
