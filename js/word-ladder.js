const DATABASE_URL = "data/game-database.json";

const SELECTED_LEVEL = "B1"; // Temporary until global level selection.
const STARTING_TIME = 90;
const MAX_EXTRA_MOVES = 2;
const MIN_WORD_LENGTH = 3;
const MAX_WORD_LENGTH = 5;

let dictionaryReady = false;
let solutionPath = [];
let ladderWords = [];
let visitedWords = new Set();

let targetWord = "";
let startingWord = "";
let moves = 0;
let score = 100;
let timeLeft = STARTING_TIME;
let timerInterval = null;
let gameFinished = false;

const timerDisplay = document.getElementById("timer");
const movesDisplay = document.getElementById("moves");
const scoreDisplay = document.getElementById("score");

const targetDisplay = document.getElementById("target-word");
const startDisplay = document.getElementById("start-word");

const ladderViewport = document.getElementById("ladder-viewport");
const ladderTrack = document.getElementById("ladder-track");
const ninja = document.getElementById("ninja");

const wordForm = document.getElementById("word-form");
const wordInput = document.getElementById("word-input");
const submitButton = document.getElementById("submit-button");

const feedback = document.getElementById("feedback");
const historyDisplay = document.getElementById("word-history");

const resultPanel = document.getElementById("result-panel");
const resultIcon = document.getElementById("result-icon");
const resultTitle = document.getElementById("result-title");
const resultMessage = document.getElementById("result-message");
const restartButton = document.getElementById("restart-button");


// --------------------------------------------------
// DICTIONARY AND DATABASE
// --------------------------------------------------

async function initialiseGame() {

    try {

        feedback.textContent = "Loading the English dictionary...";
        submitButton.disabled = true;

        await GameDictionary.load();

        dictionaryReady = true;

        console.log(
            "Dictionary words:",
            GameDictionary.getWordCount()
        );

        feedback.textContent = "Preparing your word ladder...";

        const response = await fetch(DATABASE_URL);

        if (!response.ok) {
            throw new Error("Could not load the vocabulary database.");
        }

        const database = await response.json();

        const vocabulary = database.records.filter(record =>
            record.category === "vocabulary" &&
            record.level === SELECTED_LEVEL
        );

        const puzzle = findPuzzle(vocabulary);

        if (!puzzle) {
            throw new Error(
                "Could not find a suitable word ladder. Check the dictionary."
            );
        }

        solutionPath = puzzle;

        console.log("Word ladder:", solutionPath);

        startGame();

    } catch (error) {

        console.error("Word Ladder error:", error);

        feedback.textContent =
            "Could not load the game. Check your dictionary and database files.";

        feedback.style.color = "#F20B83";

        submitButton.disabled = true;
    }
}


// --------------------------------------------------
// WORD LADDER GENERATION
// --------------------------------------------------

function findPuzzle(vocabulary) {

    const candidates = [
        ...new Set(
            vocabulary
                .map(record => record.term.toLowerCase().trim())
                .filter(word =>
                    /^[a-z]+$/.test(word) &&
                    word.length >= MIN_WORD_LENGTH &&
                    word.length <= MAX_WORD_LENGTH &&
                    GameDictionary.isValidWord(word)
                )
        )
    ];

    console.log("Eligible starting and target words:", candidates.length);

    // Group vocabulary by word length.
    const groups = {};

    candidates.forEach(word => {

        if (!groups[word.length]) {
            groups[word.length] = [];
        }

        groups[word.length].push(word);
    });

    // Try random pairs from the selected CEFR level.
    for (let attempt = 0; attempt < 35; attempt++) {

        const availableLengths = Object.keys(groups)
            .filter(length => groups[length].length >= 2);

        if (availableLengths.length === 0) break;

        const length = availableLengths[
            Math.floor(Math.random() * availableLengths.length)
        ];

        const group = groups[length];

        const start = group[
            Math.floor(Math.random() * group.length)
        ];

        let target = start;

        while (target === start) {
            target = group[
                Math.floor(Math.random() * group.length)
            ];
        }

        const path = findShortestPath(start, target, 5, 8000);

        if (path && path.length >= 3 && path.length <= 6) {
            return path;
        }
    }

    // Backup puzzles in case the selected vocabulary
    // doesn't produce a suitable connection.
    const backupPaths = [
        ["cat", "cot", "cog", "dog"],
        ["cold", "cord", "card", "ward", "warm"],
        ["hit", "hot", "dot", "dog"],
        ["head", "heal", "teal", "tell", "tall", "tail"]
    ];

    for (const path of backupPaths) {

        const allValid = path.every(word =>
            GameDictionary.isValidWord(word)
        );

        if (allValid) {
            return path;
        }
    }

    return null;
}


// --------------------------------------------------
// SHORTEST PATH ALGORITHM
// --------------------------------------------------

function findShortestPath(start, target, maxDepth = 5, maxVisited = 8000) {

    if (start.length !== target.length) return null;

    const queue = [start];
    let queueIndex = 0;

    const parents = new Map();

    parents.set(start, null);

    while (queueIndex < queue.length) {

        const current = queue[queueIndex++];

        if (current === target) {

            const path = [];
            let word = target;

            while (word !== null) {
                path.unshift(word);
                word = parents.get(word);
            }

            return path;
        }

        const currentDepth = getPathDepth(current, parents);

        if (currentDepth >= maxDepth) continue;

        // Change each letter into every other letter.
        for (let position = 0; position < current.length; position++) {

            for (let letterCode = 97; letterCode <= 122; letterCode++) {

                const letter = String.fromCharCode(letterCode);

                if (letter === current[position]) continue;

                const nextWord =
                    current.substring(0, position) +
                    letter +
                    current.substring(position + 1);

                if (parents.has(nextWord)) continue;

                if (!GameDictionary.isValidWord(nextWord)) continue;

                parents.set(nextWord, current);
                queue.push(nextWord);

                if (nextWord === target) {

                    const path = [];
                    let word = target;

                    while (word !== null) {
                        path.unshift(word);
                        word = parents.get(word);
                    }

                    return path;
                }

                if (parents.size >= maxVisited) {
                    return null;
                }
            }
        }
    }

    return null;
}


function getPathDepth(word, parents) {

    let depth = 0;
    let current = word;

    while (parents.get(current) !== null) {
        current = parents.get(current);
        depth++;
    }

    return depth;
}


// --------------------------------------------------
// GAME START
// --------------------------------------------------

function startGame() {

    clearInterval(timerInterval);

    if (!solutionPath.length || !dictionaryReady) return;

    startingWord = solutionPath[0];
    targetWord = solutionPath[solutionPath.length - 1];

    ladderWords = [startingWord];
    visitedWords = new Set([startingWord]);

    moves = 0;
    score = 100;
    timeLeft = STARTING_TIME;
    gameFinished = false;

    targetDisplay.textContent = targetWord.toUpperCase();
    startDisplay.textContent = startingWord.toUpperCase();

    timerDisplay.textContent = formatTime(timeLeft);
    movesDisplay.textContent = moves;
    scoreDisplay.textContent = score;

    document.getElementById("level-label").textContent =
        SELECTED_LEVEL + " LEVEL";

    resultPanel.hidden = true;

    wordInput.disabled = false;
    wordInput.value = "";
    wordInput.maxLength = startingWord.length;
    wordInput.placeholder = "TYPE " + startingWord.length + " LETTERS";

    submitButton.disabled = false;

    ninja.classList.remove("victorious");
    ninja.style.transform = "translateY(0)";

    feedback.textContent = "Find your first step.";
    feedback.style.color = "#356B45";

    renderLadder();
    renderHistory();

    wordInput.focus();

    timerInterval = setInterval(updateTimer, 1000);
}


// --------------------------------------------------
// ANSWER VALIDATION
// --------------------------------------------------

function isOneLetterDifferent(first, second) {

    if (first.length !== second.length) return false;

    let differences = 0;

    for (let i = 0; i < first.length; i++) {

        if (first[i] !== second[i]) {
            differences++;
        }

        if (differences > 1) return false;
    }

    return differences === 1;
}


function submitWord(event) {

    event.preventDefault();

    if (gameFinished) return;

    const answer = wordInput.value
        .trim()
        .toLowerCase();

    if (!/^[a-z]+$/.test(answer)) {

        showFeedback("Use letters only.", "#F20B83");
        return;
    }

    if (answer.length !== startingWord.length) {

        showFeedback(
            "Your word must have " + startingWord.length + " letters.",
            "#F20B83"
        );

        return;
    }

    if (visitedWords.has(answer)) {

        showFeedback("You've already used that word!", "#F20B83");
        wordInput.value = "";
        return;
    }

    if (!GameDictionary.isValidWord(answer)) {

        showFeedback("That isn't in the English dictionary.", "#F20B83");
        wordInput.select();
        return;
    }

    const currentWord = ladderWords[ladderWords.length - 1];

    if (!isOneLetterDifferent(currentWord, answer)) {

        showFeedback(
            "You can only change ONE letter at a time!",
            "#F20B83"
        );

        wordInput.select();
        return;
    }

    const maximumMoves =
        solutionPath.length - 1 + MAX_EXTRA_MOVES;

    const remainingMoves = maximumMoves - moves - 1;

    // Check that the submitted word can still reach the target.
    const remainingPath = findShortestPath(
        answer,
        targetWord,
        remainingMoves,
        8000
    );

    if (!remainingPath) {

        showFeedback(
            "Valid word, but it won't get you to the target in time. Try another route!",
            "#F20B83"
        );

        wordInput.select();
        return;
    }

    // Accept the answer.
    ladderWords.push(answer);
    visitedWords.add(answer);

    moves++;

    score = Math.max(0, score - 5);

    movesDisplay.textContent = moves;
    scoreDisplay.textContent = score;

    renderLadder();
    renderHistory();
    animateNinja();

    wordInput.value = "";

    showFeedback(
        "Excellent! The ninja is climbing!",
        "#356B45"
    );

    if (answer === targetWord) {

        finishGame(true);
        return;
    }

    if (moves >= maximumMoves) {

        finishGame(false, "You ran out of moves!");
        return;
    }

    wordInput.focus();
}


// --------------------------------------------------
// NINJA ANIMATION
// --------------------------------------------------

function animateNinja() {

    ninja.style.transform =
        "translateY(-" + (moves * 76) + "px)";

    ninja.classList.remove("jumping");

    // Restart the animation.
    void ninja.offsetWidth;

    ninja.classList.add("jumping");

    setTimeout(() => {
        ninja.classList.remove("jumping");
    }, 600);
}


// --------------------------------------------------
// PLATFORM DISPLAY
// --------------------------------------------------

function renderLadder() {

    ladderTrack.innerHTML = "";

    ladderWords.forEach((word, index) => {

        const row = document.createElement("div");

        row.className = "platform-row";

        if (index === 0) {
            row.classList.add("start-platform");
        }

        if (index === ladderWords.length - 1) {
            row.classList.add("current-platform");
        }

        const label = document.createElement("span");
        label.className = "platform-label";

        if (index === 0) {
            label.textContent = "START";
        } else {
            label.textContent = "STEP " + index;
        }

        const wordDisplay = document.createElement("span");
        wordDisplay.className = "platform-word";
        wordDisplay.textContent = word.toUpperCase();

        row.appendChild(label);
        row.appendChild(wordDisplay);

        ladderTrack.appendChild(row);
    });

    // Keep the ninja inside the moving platform structure.
    ladderTrack.appendChild(ninja);

    // Follow the ninja as the ladder grows.
    ladderViewport.scrollTop = ladderViewport.scrollHeight;
}


function renderHistory() {

    historyDisplay.innerHTML = "";

    ladderWords.forEach((word, index) => {

        const tag = document.createElement("span");

        tag.className = "history-word";
        tag.textContent = word.toUpperCase();

        historyDisplay.appendChild(tag);
    });
}


// --------------------------------------------------
// TIMER
// --------------------------------------------------

function updateTimer() {

    if (gameFinished) return;

    timeLeft--;

    timerDisplay.textContent = formatTime(timeLeft);

    if (timeLeft <= 15) {
        timerDisplay.style.color = "#F20B83";
    }

    if (timeLeft <= 0) {
        finishGame(false, "Time ran out!");
    }
}


function formatTime(seconds) {

    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return (
        String(minutes).padStart(2, "0") +
        ":" +
        String(remainingSeconds).padStart(2, "0")
    );
}


// --------------------------------------------------
// FEEDBACK AND RESULTS
// --------------------------------------------------

function showFeedback(message, colour) {

    feedback.textContent = message;
    feedback.style.color = colour;
}


function finishGame(won, reason = "") {

    if (gameFinished) return;

    gameFinished = true;

    clearInterval(timerInterval);

    wordInput.disabled = true;
    submitButton.disabled = true;

    resultPanel.hidden = false;

    if (won) {

        const timeBonus = timeLeft;
        const moveBonus = Math.max(
            0,
            (solutionPath.length - 1 + MAX_EXTRA_MOVES - moves) * 10
        );

        score += timeBonus + moveBonus;

        scoreDisplay.textContent = score;

        resultIcon.textContent = "★";
        resultTitle.textContent = "VICTORY!";

        resultMessage.textContent =
            "You reached " +
            targetWord.toUpperCase() +
            " in " +
            moves +
            " moves, with " +
            timeLeft +
            " seconds remaining. Final score: " +
            score +
            " points.";

        ninja.classList.add("victorious");

        showFeedback("The ninja reached the summit!", "#356B45");

    } else {

        resultIcon.textContent = "!";
        resultTitle.textContent = "GAME OVER";

        resultMessage.textContent =
            reason +
            " You reached " +
            ladderWords[ladderWords.length - 1].toUpperCase() +
            ". Final score: " +
            score +
            " points.";

        showFeedback(reason, "#F20B83");
    }
}


// --------------------------------------------------
// BUTTONS
// --------------------------------------------------

wordForm.addEventListener("submit", submitWord);

restartButton.addEventListener("click", () => {
    initialiseGame();
});


// --------------------------------------------------
// LAUNCH GAME
// --------------------------------------------------

initialiseGame();
