const DATABASE_URL = "data/game-database.json";

// Temporary test level.
// We will connect this to the main game level selector later.
const SELECTED_LEVEL = "B1";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

let words = [];
let currentWord = "";
let guessedLetters = new Set();
let wrongGuesses = 0;
let score = 100;
let gameOver = false;
let previousWord = "";

const wordDisplay = document.getElementById("word-display");
const alphabetDisplay = document.getElementById("alphabet");
const scoreDisplay = document.getElementById("score");
const messageDisplay = document.getElementById("game-message");
const ninjaMessage = document.getElementById("ninja-message");
const restartButton = document.getElementById("restart-button");

const ninjaParts = [
    "part-head",
    "part-body",
    "part-left-arm",
    "part-right-arm",
    "part-left-leg",
    "part-right-leg"
];

// Load vocabulary from the central database.
async function loadDatabase() {

    messageDisplay.textContent = "Loading vocabulary...";
    messageDisplay.style.color = "#142B78";

    try {

        const response = await fetch(DATABASE_URL);

        if (!response.ok) {
            throw new Error("Could not load the database.");
        }

        const database = await response.json();

        // Select single-word vocabulary at the chosen CEFR level.
        const filteredRecords = database.records.filter(record => {

            return (
                record.category === "vocabulary" &&
                record.level === SELECTED_LEVEL &&
                typeof record.term === "string" &&
                /^[a-zA-Z]+$/.test(record.term.trim())
            );

        });

        // Remove duplicate word forms while preserving separate
        // meanings in the original central database.
        words = [
            ...new Set(
                filteredRecords.map(record =>
                    record.term.trim().toUpperCase()
                )
            )
        ];

        if (words.length === 0) {
            throw new Error(
                "No suitable words found for " + SELECTED_LEVEL
            );
        }

        console.log("NinjaGame database loaded.");
        console.log("Selected level:", SELECTED_LEVEL);
        console.log("Available Hangman words:", words.length);
        console.log("Words:", words);

        startGame();

    } catch (error) {

        console.error("Database error:", error);

        messageDisplay.textContent =
            "Could not load vocabulary. Check the database file.";

        messageDisplay.style.color = "#F20B83";

        ninjaMessage.textContent = "Database unavailable.";

    }
}

function startGame() {

    if (words.length === 0) {
        return;
    }

    let newWord;

    do {
        newWord = words[Math.floor(Math.random() * words.length)];
    } while (newWord === previousWord && words.length > 1);

    currentWord = newWord;
    previousWord = newWord;

    guessedLetters = new Set([
        currentWord[0],
        currentWord[currentWord.length - 1]
    ]);

    wrongGuesses = 0;
    score = 100;
    gameOver = false;

    messageDisplay.textContent = "Select a letter to begin.";
    messageDisplay.style.color = "#356B45";

    ninjaMessage.textContent = "Your ninja is ready!";

    renderGame();
}

function renderGame() {

    renderWord();
    renderAlphabet();
    renderNinja();

    scoreDisplay.textContent = score;
}

function renderWord() {

    wordDisplay.innerHTML = "";

    for (const letter of currentWord) {

        const slot = document.createElement("div");

        slot.classList.add("letter-slot");

        if (guessedLetters.has(letter) || gameOver) {
            slot.textContent = letter;
        } else {
            slot.textContent = "";
        }

        wordDisplay.appendChild(slot);
    }
}

function renderAlphabet() {

    alphabetDisplay.innerHTML = "";

    alphabet.forEach(letter => {

        const button = document.createElement("button");

        button.textContent = letter;
        button.classList.add("letter-button");

        if (guessedLetters.has(letter)) {

            button.disabled = true;

            if (currentWord.includes(letter)) {
                button.classList.add("correct");
            } else {
                button.classList.add("incorrect");
            }
        }

        button.addEventListener("click", () => {
            guessLetter(letter);
        });

        alphabetDisplay.appendChild(button);
    });
}

function renderNinja() {

    ninjaParts.forEach((part, index) => {

        const element = document.getElementById(part);

        if (index < wrongGuesses) {
            element.classList.add("visible");
        } else {
            element.classList.remove("visible");
        }
    });

    const lives = document.querySelectorAll("#lives span");

    lives.forEach((life, index) => {

        if (index < wrongGuesses) {
            life.classList.add("lost");
        } else {
            life.classList.remove("lost");
        }
    });

    const messages = [
        "Your ninja is ready!",
        "Careful! Your ninja is appearing!",
        "Watch your guesses!",
        "The ninja is taking shape!",
        "Not many chances left!",
        "One last chance!",
        "Your ninja has been caught!"
    ];

    ninjaMessage.textContent = messages[wrongGuesses];
}

function guessLetter(letter) {

    if (gameOver || guessedLetters.has(letter) || !currentWord) {
        return;
    }

    guessedLetters.add(letter);

    // Every new letter costs 5 points.
    score = Math.max(0, score - 5);

    if (!currentWord.includes(letter)) {
        wrongGuesses++;
    }

    renderGame();

    checkGameStatus();
}

function checkGameStatus() {

    const won = [...currentWord].every(letter =>
        guessedLetters.has(letter)
    );

    if (won) {

        gameOver = true;

        messageDisplay.textContent =
            "EXCELLENT! You found the word!";

        messageDisplay.style.color = "#356B45";

        ninjaMessage.textContent = "Victory! Your ninja survives!";

        renderGame();

        return;
    }

    if (wrongGuesses >= 6) {

        gameOver = true;

        messageDisplay.textContent =
            "GAME OVER! The word was " + currentWord;

        messageDisplay.style.color = "#F20B83";

        ninjaMessage.textContent = "Your ninja has been caught!";

        renderGame();

        return;
    }
}

// Allow players to use their physical keyboard.
document.addEventListener("keydown", event => {

    const letter = event.key.toUpperCase();

    if (/^[A-Z]$/.test(letter)) {
        guessLetter(letter);
    }

});

// Start a new game.
restartButton.addEventListener("click", startGame);

// Load the database and launch the first game.
loadDatabase();
