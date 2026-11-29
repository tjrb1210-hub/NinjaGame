const DATABASE_URL = "data/game-database.json";
const SELECTED_LEVEL = "B1";

const GAME_DURATION = 60;
const STARTING_LIVES = 3;
const POINTS_PER_ANSWER = 10;

let database = [];
let questions = [];
let currentQuestion = null;

let score = 0;
let lives = STARTING_LIVES;
let timeLeft = GAME_DURATION;
let streak = 0;

let timerInterval = null;
let answerLocked = false;
let gameRunning = false;

const scoreDisplay = document.getElementById("score");
const timerDisplay = document.getElementById("timer");
const livesDisplay = document.getElementById("lives");
const streakDisplay = document.getElementById("streak");

const sentenceDisplay = document.getElementById("sentence");
const answersDisplay = document.getElementById("answers");
const feedbackDisplay = document.getElementById("feedback");
const roundLabel = document.getElementById("round-label");

const startButton = document.getElementById("start-button");


function shuffle(array) {
    const result = [...array];

    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }

    return result;
}


async function loadDatabase() {
    try {
        const response = await fetch(DATABASE_URL);

        if (!response.ok) {
            throw new Error("Could not load the game database.");
        }

        const data = await response.json();

        database = data.records || [];

        console.log("Fill the Gaps database loaded:", database.length);

        return true;

    } catch (error) {
        console.error(error);
        feedbackDisplay.textContent =
            "DATABASE ERROR — make sure you are using Live Server.";
        startButton.disabled = true;
        return false;
    }
}


// Find examples containing the exact target term.
function buildQuestions() {

    const candidates = database.filter(record => {

        if (record.level !== SELECTED_LEVEL) return false;
        if (!record.term || !record.example) return false;

        const term = String(record.term).trim();
        const example = String(record.example).trim();

        if (term.length < 2 || term.length > 35) return false;
        if (example.length < 20 || example.length > 250) return false;

        return example.toLowerCase().includes(term.toLowerCase());
    });

    const vocabulary = database.filter(record => {
        return record.level === SELECTED_LEVEL &&
            record.category === "vocabulary" &&
            record.term;
    });

    questions = candidates.map(record => {

        const term = String(record.term).trim();
        const example = String(record.example).trim();

        const position = example.toLowerCase().indexOf(term.toLowerCase());

        if (position === -1) return null;

        const sentence =
            example.slice(0, position) +
            "___" +
            example.slice(position + term.length);

        // Prefer distractors from the same grammatical category.
        const partOfSpeech = String(record.partOfSpeech || "").toLowerCase();

        let distractorPool = vocabulary.filter(item => {
            const itemTerm = String(item.term).trim();

            if (!itemTerm) return false;
            if (itemTerm.toLowerCase() === term.toLowerCase()) return false;

            if (partOfSpeech && item.partOfSpeech) {
                return String(item.partOfSpeech).toLowerCase() === partOfSpeech;
            }

            return true;
        });

        if (distractorPool.length < 3) {
            distractorPool = vocabulary.filter(item => {
                return String(item.term).trim().toLowerCase() !== term.toLowerCase();
            });
        }

        const distractors = shuffle(
            [...new Set(distractorPool.map(item =>
                String(item.term).trim()
            ))]
        ).slice(0, 3);

        if (distractors.length < 3) return null;

        const options = shuffle([
            term,
            ...distractors
        ]);

        return {
            sentence,
            answer: term,
            options,
            meaning: record.meaning || "",
            category: record.category
        };
    }).filter(Boolean);

    console.log("Available Fill the Gaps questions:", questions.length);
}


function updateScoreboard() {
    scoreDisplay.textContent = String(score).padStart(3, "0");
    timerDisplay.textContent = timeLeft;
    livesDisplay.textContent =
        Array.from({ length: STARTING_LIVES }, (_, index) =>
            index < lives ? "♥" : "♡"
        ).join(" ");
    streakDisplay.textContent = streak;
}


function displayQuestion() {

    if (!gameRunning) return;

    if (questions.length === 0) {
        endGame("NO MORE QUESTIONS!");
        return;
    }

    currentQuestion = questions.pop();
    answerLocked = false;

    roundLabel.textContent = `QUESTION ${questions.length + 1}`;

    sentenceDisplay.replaceChildren();

    const parts = currentQuestion.sentence.split("___");

    const before = document.createTextNode(parts[0]);
    const gap = document.createElement("span");
    gap.className = "gap";
    gap.textContent = "_______";

    const after = document.createTextNode(parts[1] || "");

    sentenceDisplay.append(before, gap, after);

    answersDisplay.replaceChildren();

    currentQuestion.options.forEach((option, index) => {

        const button = document.createElement("button");

        button.className = "answer";
        button.textContent = `${String.fromCharCode(65 + index)}. ${option}`;
        button.disabled = false;

        button.addEventListener("click", () => {
            checkAnswer(option, button);
        });

        answersDisplay.appendChild(button);
    });

    feedbackDisplay.textContent = "Choose the missing word.";
}


function checkAnswer(selected, selectedButton) {

    if (!gameRunning || answerLocked) return;

    answerLocked = true;

    const buttons = [...answersDisplay.querySelectorAll(".answer")];

    buttons.forEach(button => {
        button.disabled = true;

        if (button.textContent.slice(3).toLowerCase() ===
            currentQuestion.answer.toLowerCase()) {
            button.classList.add("correct");
        }
    });

    if (selected.toLowerCase() === currentQuestion.answer.toLowerCase()) {

        streak++;

        const bonus = Math.min(streak - 1, 5) * 2;
        const points = POINTS_PER_ANSWER + bonus;

        score += points;

        feedbackDisplay.textContent =
            `CORRECT! +${points} POINTS${streak > 1 ? " — " + streak + " STREAK!" : ""}`;

        selectedButton.classList.add("correct");

    } else {

        lives--;
        streak = 0;

        selectedButton.classList.add("wrong");

        feedbackDisplay.textContent =
            `WRONG! The answer was "${currentQuestion.answer}".`;

    }

    updateScoreboard();

    if (lives <= 0) {
        setTimeout(() => endGame("OUT OF LIVES!"), 900);
        return;
    }

    setTimeout(() => {
        if (gameRunning) displayQuestion();
    }, 850);
}


function startTimer() {

    clearInterval(timerInterval);

    timerInterval = setInterval(() => {

        if (!gameRunning) return;

        timeLeft--;
        updateScoreboard();

        if (timeLeft <= 0) {
            endGame("TIME'S UP!");
        }

    }, 1000);
}


function startGame() {

    if (questions.length < 4) {
        feedbackDisplay.textContent =
            "Not enough questions found. Check your database.";
        return;
    }

    score = 0;
    lives = STARTING_LIVES;
    timeLeft = GAME_DURATION;
    streak = 0;

    gameRunning = true;
    answerLocked = false;

    questions = shuffle([...questions]);

    updateScoreboard();

    startButton.textContent = "RESTART GAME";
    startButton.style.display = "none";

    displayQuestion();
    startTimer();
}


function endGame(message) {

    gameRunning = false;
    answerLocked = true;

    clearInterval(timerInterval);

    roundLabel.textContent = "GAME OVER";

    sentenceDisplay.textContent = message;

    answersDisplay.replaceChildren();

    feedbackDisplay.textContent =
        `FINAL SCORE: ${score} POINTS`;

    startButton.textContent = "PLAY AGAIN";
    startButton.style.display = "inline-block";
}


startButton.addEventListener("click", startGame);


async function initialiseGame() {

    startButton.disabled = true;
    feedbackDisplay.textContent = "Loading vocabulary database...";

    const loaded = await loadDatabase();

    if (!loaded) return;

    buildQuestions();

    if (questions.length < 4) {
        feedbackDisplay.textContent =
            "Not enough suitable example sentences were found.";
        return;
    }

    startButton.disabled = false;

    feedbackDisplay.textContent =
        `${questions.length} questions ready. Good luck, ninja!`;

    updateScoreboard();
}


initialiseGame();