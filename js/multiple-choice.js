const DATABASE_URL = "data/game-database.json";

const SELECTED_LEVEL = "B1"; // Temporary until global level selection.

const TOTAL_QUESTIONS = 10;
const STARTING_TIME = 60;

let questionBank = [];
let currentQuestions = [];
let currentQuestionIndex = 0;
let score = 0;
let timeLeft = STARTING_TIME;
let streak = 0;
let timerInterval = null;
let answered = false;
let gameFinished = false;

const timerDisplay = document.getElementById("timer");
const questionNumberDisplay = document.getElementById("question-number");
const scoreDisplay = document.getElementById("score");
const progressBar = document.getElementById("progress-bar");

const categoryLabel = document.getElementById("category-label");
const levelLabel = document.getElementById("level-label");
const questionWord = document.getElementById("question-word");
const exampleSentence = document.getElementById("example-sentence");

const answerOptions = document.getElementById("answer-options");
const feedback = document.getElementById("feedback");
const streakDisplay = document.getElementById("streak");

const nextButton = document.getElementById("next-button");

const resultPanel = document.getElementById("result-panel");
const resultIcon = document.getElementById("result-icon");
const resultTitle = document.getElementById("result-title");
const resultMessage = document.getElementById("result-message");
const finalScoreDisplay = document.getElementById("final-score");
const restartButton = document.getElementById("restart-button");


// --------------------------------------------------
// LOAD THE SHARED DATABASE
// --------------------------------------------------

async function loadDatabase() {

    try {

        feedback.textContent = "Preparing your questions...";

        const response = await fetch(DATABASE_URL);

        if (!response.ok) {
            throw new Error("Could not load the vocabulary database.");
        }

        const database = await response.json();

        const eligibleCategories = [
            "vocabulary",
            "collocation",
            "idiom",
            "phrasalVerb",
            "confusedWord"
        ];

        questionBank = database.records
            .filter(record =>
                record.level === SELECTED_LEVEL &&
                eligibleCategories.includes(record.category) &&
                record.term &&
                record.meaning &&
                record.meaning.trim().length > 5
            )
            .map(record => ({
                term: record.term.trim(),
                meaning: record.meaning.trim(),
                example: record.example || "",
                category: record.category,
                level: record.level
            }));

        // Remove duplicate term-definition combinations.
        const uniqueQuestions = new Map();

        questionBank.forEach(question => {

            const key =
                question.term.toLowerCase() +
                "|" +
                question.meaning.toLowerCase();

            if (!uniqueQuestions.has(key)) {
                uniqueQuestions.set(key, question);
            }
        });

        questionBank = [...uniqueQuestions.values()];

        console.log("Multiple Choice database loaded.");
        console.log("Selected level:", SELECTED_LEVEL);
        console.log("Available questions:", questionBank.length);

        if (questionBank.length < 4) {
            throw new Error("Not enough questions in this level.");
        }

        startGame();

    } catch (error) {

        console.error("Multiple Choice error:", error);

        questionWord.textContent = "ERROR";

        feedback.textContent =
            "Could not load questions. Check the database file.";

        feedback.style.color = "#F20B83";
    }
}


// --------------------------------------------------
// QUESTION GENERATION
// --------------------------------------------------

function shuffleArray(array) {

    const shuffled = [...array];

    for (let i = shuffled.length - 1; i > 0; i--) {

        const j = Math.floor(Math.random() * (i + 1));

        [shuffled[i], shuffled[j]] =
            [shuffled[j], shuffled[i]];
    }

    return shuffled;
}


function generateQuestions() {

    const shuffledBank = shuffleArray(questionBank);

    currentQuestions = shuffledBank
        .slice(0, Math.min(TOTAL_QUESTIONS, shuffledBank.length))
        .map(question => {

            // Distractors must have different definitions.
            const distractors = shuffleArray(
                questionBank.filter(candidate =>
                    candidate.meaning.toLowerCase() !==
                    question.meaning.toLowerCase()
                )
            ).slice(0, 3);

            const options = shuffleArray([
                {
                    meaning: question.meaning,
                    correct: true
                },
                ...distractors.map(candidate => ({
                    meaning: candidate.meaning,
                    correct: false
                }))
            ]);

            return {
                ...question,
                options
            };
        });

    // Remove any questions that couldn't produce four options.
    currentQuestions = currentQuestions.filter(question =>
        question.options.length === 4
    );
}


// --------------------------------------------------
// START GAME
// --------------------------------------------------

function startGame() {

    clearInterval(timerInterval);

    generateQuestions();

    if (currentQuestions.length === 0) {

        feedback.textContent = "Could not generate questions.";
        return;
    }

    currentQuestionIndex = 0;
    score = 0;
    streak = 0;
    timeLeft = STARTING_TIME;
    answered = false;
    gameFinished = false;

    scoreDisplay.textContent = score;
    timerDisplay.textContent = formatTime(timeLeft);
    timerDisplay.style.color = "";

    streakDisplay.textContent = "STREAK: 0";

    levelLabel.textContent = SELECTED_LEVEL + " LEVEL";

    resultPanel.hidden = true;

    nextButton.disabled = true;

    showQuestion();

    timerInterval = setInterval(updateTimer, 1000);
}


// --------------------------------------------------
// DISPLAY QUESTION
// --------------------------------------------------

function showQuestion() {

    if (gameFinished) return;

    answered = false;

    const question = currentQuestions[currentQuestionIndex];

    questionNumberDisplay.textContent =
        (currentQuestionIndex + 1) +
        "/" +
        currentQuestions.length;

    progressBar.style.width =
        (currentQuestionIndex / currentQuestions.length * 100) + "%";

    questionWord.textContent = question.term.toUpperCase();

    exampleSentence.textContent = question.example
        ? '"' + question.example + '"'
        : "";

    categoryLabel.textContent =
        question.category.replace(/([A-Z])/g, " $1").toUpperCase();

    answerOptions.innerHTML = "";

    feedback.textContent = "Choose your answer!";
    feedback.style.color = "#E8BD27";

    nextButton.disabled = true;

    const letters = ["A", "B", "C", "D"];

    question.options.forEach((option, index) => {

        const button = document.createElement("button");

        button.className = "answer-option";
        button.type = "button";

        const letter = document.createElement("span");
        letter.className = "option-letter";
        letter.textContent = letters[index];

        const text = document.createElement("span");
        text.className = "option-text";
        text.textContent = option.meaning;

        button.appendChild(letter);
        button.appendChild(text);

        button.addEventListener("click", () => {
            selectAnswer(index);
        });

        answerOptions.appendChild(button);
    });
}


// --------------------------------------------------
// ANSWER SELECTION
// --------------------------------------------------

function selectAnswer(selectedIndex) {

    if (answered || gameFinished) return;

    answered = true;

    const question = currentQuestions[currentQuestionIndex];

    const buttons = [
        ...answerOptions.querySelectorAll(".answer-option")
    ];

    const selectedOption = question.options[selectedIndex];

    buttons.forEach((button, index) => {

        button.disabled = true;

        if (question.options[index].correct) {
            button.classList.add("correct");
        } else if (index === selectedIndex) {
            button.classList.add("incorrect");
        } else {
            button.classList.add("muted");
        }
    });

    if (selectedOption.correct) {

        streak++;

        const speedBonus = Math.floor(timeLeft / 10);
        const streakBonus = Math.min(streak * 2, 10);

        const pointsEarned = 10 + speedBonus + streakBonus;

        score += pointsEarned;

        feedback.textContent =
            "CORRECT! +" + pointsEarned + " POINTS";

        feedback.style.color = "#69A97A";

    } else {

        streak = 0;

        feedback.textContent =
            "NOT QUITE! The correct answer is highlighted.";

        feedback.style.color = "#F20B83";
    }

    scoreDisplay.textContent = score;
    streakDisplay.textContent = "STREAK: " + streak;

    nextButton.disabled = false;

    if (currentQuestionIndex === currentQuestions.length - 1) {
        nextButton.textContent = "SEE RESULTS →";
    } else {
        nextButton.textContent = "NEXT QUESTION →";
    }
}


// --------------------------------------------------
// NEXT QUESTION
// --------------------------------------------------

function nextQuestion() {

    if (!answered || gameFinished) return;

    currentQuestionIndex++;

    if (currentQuestionIndex >= currentQuestions.length) {

        finishGame(true);
        return;
    }

    showQuestion();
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
        finishGame(false);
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
// RESULTS
// --------------------------------------------------

function finishGame(completed) {

    if (gameFinished) return;

    gameFinished = true;

    clearInterval(timerInterval);

    nextButton.disabled = true;

    answerOptions
        .querySelectorAll("button")
        .forEach(button => button.disabled = true);

    progressBar.style.width = "100%";

    resultPanel.hidden = false;

    finalScoreDisplay.textContent = score;

    const correctAnswers = currentQuestions
        .slice(0, currentQuestionIndex + (answered ? 1 : 0))
        .filter(question => {
            return question.options.some(option =>
                option.correct && option.selected
            );
        }).length;

    // Count correct answers from the score-independent answer tracking.
    const totalQuestions = currentQuestions.length;

    if (completed) {

        resultIcon.textContent = "★";
        resultTitle.textContent = "ROUND COMPLETE!";

        resultMessage.textContent =
            "You completed all " +
            totalQuestions +
            " questions. You earned " +
            score +
            " points.";

        feedback.textContent = "Excellent work!";
        feedback.style.color = "#69A97A";

    } else {

        resultIcon.textContent = "!";
        resultTitle.textContent = "TIME'S UP!";

        resultMessage.textContent =
            "You reached question " +
            Math.min(currentQuestionIndex + 1, totalQuestions) +
            " of " +
            totalQuestions +
            ". Your score is " +
            score +
            " points.";

        feedback.textContent = "The clock ran out!";
        feedback.style.color = "#F20B83";
    }
}


// --------------------------------------------------
// BUTTONS
// --------------------------------------------------

nextButton.addEventListener("click", nextQuestion);

restartButton.addEventListener("click", () => {
    startGame();
});


// --------------------------------------------------
// LAUNCH
// --------------------------------------------------

loadDatabase();
