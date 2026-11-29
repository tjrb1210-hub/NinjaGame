const DATABASE_URL = "data/game-database.json";
const SELECTED_LEVEL = "B1";

const GAME_DURATION = 60;
const STARTING_LIVES = 3;

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const scoreDisplay = document.getElementById("score");
const timerDisplay = document.getElementById("timer");
const comboDisplay = document.getElementById("combo");
const livesDisplay = document.getElementById("lives");

const targetDisplay = document.getElementById("target-category");
const instructionDisplay = document.getElementById("mission-instruction");
const roundDisplay = document.getElementById("round-label");

const startOverlay = document.getElementById("start-overlay");
const resultOverlay = document.getElementById("result-overlay");
const startButton = document.getElementById("start-button");
const restartButton = document.getElementById("restart-button");

const resultTitle = document.getElementById("result-title");
const finalScoreDisplay = document.getElementById("final-score");
const resultDescription = document.getElementById("result-description");
const gameMessage = document.getElementById("game-message");

let database = [];
let availableCategories = [];

let objects = [];
let particles = [];
let bladeTrail = [];

let score = 0;
let lives = STARTING_LIVES;
let combo = 1;
let timeLeft = GAME_DURATION;

let currentTarget = null;

let gameRunning = false;
let lastFrame = 0;
let lastSpawn = 0;
let spawnInterval = 680;
let elapsedTime = 0;
let animationId = null;

let pointerDown = false;
let pointerPosition = null;

let screenWidth = 0;
let screenHeight = 0;
let deviceScale = 1;

let ninjaSwingUntil = 0;
let ninjaHitUntil = 0;
let hitPauseUntil = 0;

const CATEGORY_NAMES = {
    noun: "NOUNS",
    verb: "VERBS",
    adjective: "ADJECTIVES",
    adverb: "ADVERBS",
    preposition: "PREPOSITIONS",
    conjunction: "CONJUNCTIONS",
    pronoun: "PRONOUNS",
    determiner: "DETERMINERS",
    interjection: "INTERJECTIONS"
};

const CATEGORY_INSTRUCTIONS = {
    noun: "Slice the nouns. Avoid everything else!",
    verb: "Slice the verbs. Avoid everything else!",
    adjective: "Slice the adjectives. Avoid everything else!",
    adverb: "Slice the adverbs. Avoid everything else!",
    preposition: "Slice the prepositions. Avoid everything else!",
    conjunction: "Slice the conjunctions. Avoid everything else!",
    pronoun: "Slice the pronouns. Avoid everything else!",
    determiner: "Slice the determiners. Avoid everything else!",
    interjection: "Slice the interjections. Avoid everything else!"
};

// --------------------------------------------------
// DATABASE
// --------------------------------------------------

function normalisePartOfSpeech(value) {
    if (!value) return null;

    const text = String(value).toLowerCase().trim();

    if (text.includes("noun")) return "noun";
    if (text.includes("adjective") || text === "adj") return "adjective";
    if (text.includes("adverb") || text === "adv") return "adverb";
    if (text.includes("verb")) return "verb";
    if (text.includes("preposition")) return "preposition";
    if (text.includes("conjunction")) return "conjunction";
    if (text.includes("pronoun")) return "pronoun";
    if (text.includes("determiner") || text.includes("article")) return "determiner";
    if (text.includes("interjection")) return "interjection";

    return null;
}

async function loadDatabase() {
    try {
        const response = await fetch(DATABASE_URL);

        if (!response.ok) {
            throw new Error("Could not load the game database.");
        }

        const data = await response.json();

        database = data.records
            .filter(record =>
                record.category === "vocabulary" &&
                record.level === SELECTED_LEVEL &&
                record.term &&
                /^[a-zA-Z]+$/.test(record.term.trim())
            )
            .map(record => ({
                word: record.term.trim().toUpperCase(),
                partOfSpeech: normalisePartOfSpeech(record.partOfSpeech)
            }))
            .filter(record => record.partOfSpeech);

        const unique = new Map();

        database.forEach(record => {
            const key = `${record.word}-${record.partOfSpeech}`;
            unique.set(key, record);
        });

        database = [...unique.values()];

        const counts = {};

        database.forEach(record => {
            counts[record.partOfSpeech] =
                (counts[record.partOfSpeech] || 0) + 1;
        });

        availableCategories = Object.keys(counts)
            .filter(category => counts[category] >= 5);

        if (availableCategories.length < 1) {
            throw new Error("Not enough grammatical categories found.");
        }

        console.log("Slice the Grammar database loaded.");
        console.log("Level:", SELECTED_LEVEL);
        console.log("Words:", database.length);
        console.log("Categories:", counts);

        startButton.disabled = false;
        startButton.textContent = "START GAME";

    } catch (error) {
        console.error(error);

        targetDisplay.textContent = "DATABASE ERROR";
        instructionDisplay.textContent =
            "Could not load the vocabulary database. Open using Live Server.";

        startButton.disabled = true;
        startButton.textContent = "DATABASE ERROR";
    }
}

// --------------------------------------------------
// CANVAS
// --------------------------------------------------

function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();

    screenWidth = rect.width;
    screenHeight = rect.height;
    deviceScale = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = screenWidth * deviceScale;
    canvas.height = screenHeight * deviceScale;

    ctx.setTransform(deviceScale, 0, 0, deviceScale, 0, 0);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

// --------------------------------------------------
// TARGET SELECTION
// One category for the entire game.
// --------------------------------------------------

function chooseTargetCategory() {
    currentTarget = availableCategories[
        Math.floor(Math.random() * availableCategories.length)
    ];

    targetDisplay.textContent = CATEGORY_NAMES[currentTarget];

    instructionDisplay.textContent =
        CATEGORY_INSTRUCTIONS[currentTarget] ||
        "Slice the correct grammatical category!";

    roundDisplay.textContent = "ONE CATEGORY · ONE MISSION";
}

// --------------------------------------------------
// START GAME
// --------------------------------------------------

function startGame() {
    if (availableCategories.length < 1) return;

    cancelAnimationFrame(animationId);

    score = 0;
    lives = STARTING_LIVES;
    combo = 1;
    timeLeft = GAME_DURATION;

    objects = [];
    particles = [];
    bladeTrail = [];

    elapsedTime = 0;
    lastSpawn = 0;
    spawnInterval = 680;

    currentTarget = null;

    ninjaSwingUntil = 0;
    ninjaHitUntil = 0;
    hitPauseUntil = 0;

    gameRunning = true;
    pointerDown = false;
    pointerPosition = null;

    chooseTargetCategory();
    updateScoreboard();

    startOverlay.style.display = "none";
    resultOverlay.style.display = "none";
    gameMessage.textContent = "";

    lastFrame = performance.now();

    animationId = requestAnimationFrame(gameLoop);
}

// --------------------------------------------------
// SCOREBOARD
// --------------------------------------------------

function updateScoreboard() {
    scoreDisplay.textContent = String(score).padStart(4, "0");
    timerDisplay.textContent = Math.ceil(timeLeft);
    comboDisplay.textContent = `x${combo}`;

    livesDisplay.textContent =
        Array.from({ length: STARTING_LIVES }, (_, index) =>
            index < lives ? "♥" : "♡"
        ).join(" ");

    timerDisplay.style.color =
        timeLeft <= 10 ? "#ff4545" : "#F20B83";
}

// --------------------------------------------------
// SPAWNING
// Higher launches, slower movement and more objects.
// --------------------------------------------------

function getWordForCategory(category) {
    const pool = database.filter(
        record => record.partOfSpeech === category
    );

    if (!pool.length) return null;

    return pool[Math.floor(Math.random() * pool.length)];
}

function getDistractor() {
    const pool = database.filter(
        record => record.partOfSpeech !== currentTarget
    );

    if (!pool.length) return null;

    return pool[Math.floor(Math.random() * pool.length)];
}

function spawnObject() {
    if (objects.length >= 12) return;

    const isBomb = Math.random() < 0.07;

    let object;

    if (isBomb) {
        object = {
            type: "bomb",
            word: "",
            x: screenWidth * (0.12 + Math.random() * 0.76),
            y: screenHeight + 45,
            vx: (Math.random() - 0.5) * 2.2,
            vy: -(10 + Math.random() * 1.5),
            radius: 34,
            rotation: Math.random() * 6,
            rotationSpeed: (Math.random() - 0.5) * 0.04,
            sliced: false
        };
    } else {
        const isTarget = Math.random() < 0.68;

        const record = isTarget
            ? getWordForCategory(currentTarget)
            : getDistractor();

        if (!record) return;

        object = {
            type: isTarget ? "target" : "decoy",
            word: record.word,
            x: screenWidth * (0.10 + Math.random() * 0.80),
            y: screenHeight + 45,
            vx: (Math.random() - 0.5) * 2.6,
            vy: -(10.5 + Math.random() * 1.5),
            radius: Math.max(34, Math.min(51, 24 + record.word.length * 3)),
            rotation: (Math.random() - 0.5) * 0.25,
            rotationSpeed: (Math.random() - 0.5) * 0.018,
            sliced: false
        };
    }

    objects.push(object);
}

// --------------------------------------------------
// BACKGROUND
// --------------------------------------------------

function drawBackground() {
    ctx.fillStyle = "#10172b";
    ctx.fillRect(0, 0, screenWidth, screenHeight);

    ctx.strokeStyle = "rgba(255,255,255,0.045)";
    ctx.lineWidth = 1;

    for (let x = 0; x < screenWidth; x += 38) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, screenHeight);
        ctx.stroke();
    }

    for (let y = 0; y < screenHeight; y += 38) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(screenWidth, y);
        ctx.stroke();
    }

    ctx.fillStyle = "rgba(242,11,131,0.08)";
    ctx.fillRect(0, screenHeight - 8, screenWidth, 8);
}

// --------------------------------------------------
// THE NINJA MASCOT
// --------------------------------------------------

function drawNinja() {
    const scale = 3;
    const baseX = 25;
    const baseY = screenHeight - 103;

    const idle = Math.sin(elapsedTime * 4) * 2;
    const jumping = performance.now() < ninjaSwingUntil;

    const bob = jumping ? -5 : idle;

    const x = baseX;
    const y = baseY + bob;

    function pixel(px, py, width, height, colour) {
        ctx.fillStyle = colour;
        ctx.fillRect(
            x + px * scale,
            y + py * scale,
            width * scale,
            height * scale
        );
    }

    ctx.fillStyle = "#356B45";
    ctx.fillRect(12, screenHeight - 22, 105, 10);

    ctx.fillStyle = "#E8BD27";
    ctx.fillRect(12, screenHeight - 22, 105, 3);

    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(x + 5 * scale, screenHeight - 34, 45, 7);

    pixel(6, 16, 5, 6, "#142B78");
    pixel(14, 16, 5, 6, "#142B78");

    pixel(5, 21, 7, 2, "#171717");
    pixel(13, 21, 7, 2, "#171717");

    pixel(5, 9, 15, 9, "#142B78");
    pixel(7, 10, 11, 6, "#356B45");

    pixel(5, 16, 15, 2, "#E8BD27");

    pixel(2, 10, 4, 7, "#171717");
    pixel(19, 10, 4, 6, "#171717");

    pixel(7, 1, 11, 9, "#171717");
    pixel(9, 3, 8, 4, "#E8BD27");

    pixel(8, 6, 10, 3, "#F20B83");

    pixel(10, 5, 2, 1, "#FFFFFF");
    pixel(15, 5, 2, 1, "#FFFFFF");

    pixel(6, 2, 14, 2, "#F20B83");
    pixel(19, 1, 5, 2, "#F20B83");

    pixel(23, 0, 3, 2, "#E8BD27");
    pixel(24, 2, 2, 3, "#F20B83");

    ctx.save();

    const handX = x + 21 * scale;
    const handY = y + 13 * scale;

    ctx.translate(handX, handY);

    const swingProgress = jumping
        ? (ninjaSwingUntil - performance.now()) / 280
        : 0;

    const angle = jumping
        ? -Math.PI / 2 + swingProgress * 1.6
        : -0.5;

    ctx.rotate(angle);

    ctx.fillStyle = "#E8BD27";
    ctx.fillRect(-2, -2, 6, 5);

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(1, -24, 4, 22);

    ctx.fillStyle = "#F20B83";
    ctx.fillRect(0, -25, 6, 3);

    ctx.restore();

    if (jumping) {
        ctx.fillStyle = "#E8BD27";
        ctx.font = "bold 20px Arial";
        ctx.fillText("✦", x + 80, y + 10);
    }

    if (performance.now() < ninjaHitUntil) {
        ctx.fillStyle = "#ff4545";
        ctx.font = "bold 12px monospace";
        ctx.fillText("!", x + 70, y - 5);
    }
}

// --------------------------------------------------
// OBJECT DRAWING
// --------------------------------------------------

function drawObject(object) {
    ctx.save();

    ctx.translate(object.x, object.y);
    ctx.rotate(object.rotation);

    if (object.type === "bomb") {
        ctx.fillStyle = "#282828";
        ctx.strokeStyle = "#ff4545";
        ctx.lineWidth = 4;

        ctx.beginPath();
        ctx.arc(0, 0, object.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ff4545";
        ctx.font = "bold 30px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("!", 0, 2);

        ctx.strokeStyle = "#E8BD27";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(14, -object.radius + 5);
        ctx.lineTo(27, -object.radius - 9);
        ctx.stroke();

    } else {
        const colours = object.type === "target"
            ? ["#F20B83", "#142B78", "#356B45"]
            : ["#D99B22", "#64748b", "#7449a0"];

        object.colour = object.colour ||
            colours[Math.floor(Math.random() * colours.length)];

        ctx.shadowBlur = 17;
        ctx.shadowColor = object.colour;

        ctx.fillStyle = object.colour;
        ctx.strokeStyle = "rgba(255,255,255,0.85)";
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.arc(0, 0, object.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;

        ctx.fillStyle = "rgba(255,255,255,0.15)";
        ctx.beginPath();
        ctx.arc(
            -object.radius * 0.28,
            -object.radius * 0.3,
            object.radius * 0.22,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.fillStyle = "#FFFFFF";
        ctx.font = `bold ${Math.max(10, Math.min(16, 150 / object.word.length))}px "Roboto Mono", monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(object.word, 0, 2);
    }

    ctx.restore();
}

// --------------------------------------------------
// PARTICLES AND NINJA STARS
// --------------------------------------------------

function createParticles(x, y, colour, amount = 14) {
    for (let i = 0; i < amount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 6;

        particles.push({
            type: "particle",
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 2 + Math.random() * 4,
            colour,
            life: 35 + Math.random() * 15,
            maxLife: 50
        });
    }
}

function createNinjaStars(x, y) {
    const colours = ["#FFFFFF", "#E8BD27", "#F20B83"];

    for (let i = 0; i < 9; i++) {
        const angle = (Math.PI * 2 * i / 9) + Math.random() * 0.2;
        const speed = 3 + Math.random() * 5;

        particles.push({
            type: "star",
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            radius: 9 + Math.random() * 5,
            rotation: Math.random() * Math.PI,
            rotationSpeed: (Math.random() - 0.5) * 0.25,
            colour: colours[i % colours.length],
            life: 55,
            maxLife: 55
        });
    }

    createParticles(x, y, "#FFFFFF", 12);
}

function drawShuriken(x, y, radius, rotation, colour) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);

    ctx.fillStyle = colour;
    ctx.strokeStyle = "#171717";
    ctx.lineWidth = 1.5;

    ctx.beginPath();

    for (let i = 0; i < 8; i++) {
        const angle = (Math.PI / 4) * i;
        const distance = i % 2 === 0 ? radius : radius * 0.22;

        const px = Math.cos(angle) * distance;
        const py = Math.sin(angle) * distance;

        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
    }

    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#171717";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.13, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawParticles() {
    particles.forEach(particle => {
        ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);

        if (particle.type === "star") {
            drawShuriken(
                particle.x,
                particle.y,
                particle.radius,
                particle.rotation,
                particle.colour
            );
        } else {
            ctx.fillStyle = particle.colour;

            ctx.beginPath();
            ctx.arc(
                particle.x,
                particle.y,
                particle.radius,
                0,
                Math.PI * 2
            );
            ctx.fill();
        }
    });

    ctx.globalAlpha = 1;
}

function updateParticles() {
    particles.forEach(particle => {
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.vy += 0.12;
        particle.life--;

        if (particle.type === "star") {
            particle.rotation += particle.rotationSpeed;
        }
    });

    particles = particles.filter(particle => particle.life > 0);
}

// --------------------------------------------------
// BLADE TRAIL
// --------------------------------------------------

function drawBlade() {
    if (bladeTrail.length < 2) return;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (let i = 1; i < bladeTrail.length; i++) {
        const previous = bladeTrail[i - 1];
        const current = bladeTrail[i];

        const alpha = i / bladeTrail.length;

        ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
        ctx.lineWidth = 2 + alpha * 8;
        ctx.shadowBlur = 15;
        ctx.shadowColor = "#F20B83";

        ctx.beginPath();
        ctx.moveTo(previous.x, previous.y);
        ctx.lineTo(current.x, current.y);
        ctx.stroke();
    }

    ctx.restore();
}

function updateBlade(delta) {
    bladeTrail.forEach(point => {
        point.life -= delta;
    });

    bladeTrail = bladeTrail.filter(point => point.life > 0);
}

// --------------------------------------------------
// FEEDBACK
// --------------------------------------------------

let messageTimeout;

function showMessage(message, colour = "#E8BD27") {
    gameMessage.textContent = message;
    gameMessage.style.color = colour;

    clearTimeout(messageTimeout);

    messageTimeout = setTimeout(() => {
        gameMessage.textContent = "";
    }, 750);
}

// --------------------------------------------------
// SLICING DETECTION
// --------------------------------------------------

function distanceToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;

    if (dx === 0 && dy === 0) {
        return Math.hypot(px - x1, py - y1);
    }

    const t = Math.max(
        0,
        Math.min(
            1,
            ((px - x1) * dx + (py - y1) * dy) /
            (dx * dx + dy * dy)
        )
    );

    const nearestX = x1 + t * dx;
    const nearestY = y1 + t * dy;

    return Math.hypot(px - nearestX, py - nearestY);
}

function checkSlice(previous, current) {
    if (!previous || !current) return;
    if (performance.now() < hitPauseUntil) return;

    objects.forEach(object => {
        if (object.sliced) return;

        const distance = distanceToSegment(
            object.x,
            object.y,
            previous.x,
            previous.y,
            current.x,
            current.y
        );

        if (distance < object.radius + 9) {
            sliceObject(object);
        }
    });
}

function sliceObject(object) {
    if (object.sliced || !gameRunning) return;
    if (performance.now() < hitPauseUntil) return;

    object.sliced = true;

    ninjaSwingUntil = performance.now() + 280;

    if (object.type === "bomb") {
        createParticles(object.x, object.y, "#ff4545", 24);
        loseLife("BOMB!");

    } else if (object.type === "target") {
        const bonus = Math.min(combo - 1, 5) * 2;

        score += 10 + bonus;
        combo++;

        createNinjaStars(object.x, object.y);

        if (combo >= 4) {
            showMessage(`COMBO x${combo}! +${10 + bonus}`, "#E8BD27");
        } else {
            showMessage(`NICE! +${10 + bonus}`, "#FFFFFF");
        }

    } else {
        createParticles(object.x, object.y, "#E8BD27", 16);
        loseLife("WRONG WORD!");
    }

    updateScoreboard();
}

// --------------------------------------------------
// LIVES AND ONE-SECOND HIT PAUSE
// --------------------------------------------------

function loseLife(reason) {
    lives--;
    combo = 1;

    ninjaHitUntil = performance.now() + 1000;
    hitPauseUntil = performance.now() + 1000;

    // Stop any ongoing swipe so it cannot hit another object.
    pointerDown = false;
    pointerPosition = null;
    bladeTrail = [];

    showMessage(`${reason} -1 LIFE`, "#ff4545");

    updateScoreboard();

    if (lives <= 0) {
        endGame("OUT OF LIVES");
    }
}

// --------------------------------------------------
// UPDATE OBJECTS
// --------------------------------------------------

function updateObjects(delta) {
    const step = Math.min(delta / 16.67, 2.5);

    objects.forEach(object => {
        if (object.sliced) return;

        object.x += object.vx * step;
        object.y += object.vy * step;

        object.vy += 0.12 * step;
        object.rotation += object.rotationSpeed * step;

        if (object.x < object.radius) {
            object.x = object.radius;
            object.vx = Math.abs(object.vx);
        }

        if (object.x > screenWidth - object.radius) {
            object.x = screenWidth - object.radius;
            object.vx = -Math.abs(object.vx);
        }
    });

    objects = objects.filter(object => {
        if (object.sliced) return false;

        // Missing a correct target has no penalty.
        if (object.y > screenHeight + object.radius + 20) {
            return false;
        }

        return true;
    });
}

// --------------------------------------------------
// HIT PAUSE VISUAL
// --------------------------------------------------

function drawHitEffect() {
    if (performance.now() >= hitPauseUntil) return;

    const remaining = hitPauseUntil - performance.now();
    const alpha = Math.min(0.18, remaining / 1000 * 0.18);

    ctx.fillStyle = `rgba(255, 40, 40, ${alpha})`;
    ctx.fillRect(0, 0, screenWidth, screenHeight);

    ctx.fillStyle = "#ff4545";
    ctx.font = "bold 22px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("HIT!", screenWidth / 2, screenHeight / 2);
}

// --------------------------------------------------
// MAIN GAME LOOP
// --------------------------------------------------

function gameLoop(timestamp) {
    if (!gameRunning) return;

    const delta = Math.min(timestamp - lastFrame, 50);
    lastFrame = timestamp;

    const isPaused = timestamp < hitPauseUntil;

    // During the hit pause, freeze the timer and all gameplay.
    if (!isPaused) {
        elapsedTime += delta / 1000;
        timeLeft = Math.max(0, GAME_DURATION - elapsedTime);

        // Gradually increase the spawn rate slightly as the game progresses.
        spawnInterval = Math.max(
            580,
            680 - elapsedTime * 1.2
        );

        if (timestamp - lastSpawn > spawnInterval) {
            spawnObject();
            lastSpawn = timestamp;
        }

        updateObjects(delta);
        updateParticles();
        updateBlade(delta);
    }

    drawBackground();
    drawNinja();

    objects.forEach(drawObject);
    drawParticles();
    drawBlade();

    if (isPaused) {
        drawHitEffect();
    }

    updateScoreboard();

    if (timeLeft <= 0) {
        endGame("TIME'S UP!");
        return;
    }

    animationId = requestAnimationFrame(gameLoop);
}

// --------------------------------------------------
// MOUSE AND TOUCH CONTROLS
// --------------------------------------------------

function getPointerPosition(event) {
    const rect = canvas.getBoundingClientRect();

    return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
    };
}

canvas.addEventListener("pointerdown", event => {
    if (!gameRunning) return;
    if (performance.now() < hitPauseUntil) return;

    pointerDown = true;
    pointerPosition = getPointerPosition(event);

    bladeTrail.push({
        ...pointerPosition,
        life: 180
    });

    canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", event => {
    if (!pointerDown || !gameRunning) return;
    if (performance.now() < hitPauseUntil) return;

    const current = getPointerPosition(event);

    checkSlice(pointerPosition, current);

    bladeTrail.push({
        ...current,
        life: 180
    });

    if (bladeTrail.length > 12) {
        bladeTrail.shift();
    }

    pointerPosition = current;
});

function stopSlicing() {
    pointerDown = false;
    pointerPosition = null;
}

canvas.addEventListener("pointerup", stopSlicing);
canvas.addEventListener("pointercancel", stopSlicing);
canvas.addEventListener("pointerleave", stopSlicing);

// --------------------------------------------------
// END GAME
// --------------------------------------------------

function endGame(reason) {
    if (!gameRunning) return;

    gameRunning = false;

    cancelAnimationFrame(animationId);

    pointerDown = false;

    resultTitle.textContent =
        reason === "OUT OF LIVES" ? "OOPS!" : "NICE WORK.";

    finalScoreDisplay.textContent = String(score).padStart(4, "0");

    if (score >= 500) {
        resultDescription.textContent =
            "Outstanding slicing! Your grammar reflexes are sharp.";
    } else if (score >= 250) {
        resultDescription.textContent =
            "Great effort. You're getting quicker at spotting grammatical categories.";
    } else {
        resultDescription.textContent =
            "Keep practising. The more you play, the sharper your grammar instincts become.";
    }

    resultOverlay.style.display = "flex";
}

// --------------------------------------------------
// BUTTONS
// --------------------------------------------------

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);

// --------------------------------------------------
// INITIALISE
// --------------------------------------------------

loadDatabase();
