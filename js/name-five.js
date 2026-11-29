const DATABASE_URL = "data/game-database.json";

// Temporary test level.
// Eventually controlled by the main game level selector.
const SELECTED_LEVEL = "B1";

const MAX_ANSWERS = 5;
const STARTING_TIME = 45;

let categories = [];
let currentCategory;
let previousCategory = -1;
let acceptedAnswers = [];
let score = 0;
let timeLeft = STARTING_TIME;
let timerInterval;
let gameFinished = false;

const categoryDisplay = document.getElementById("category");
const timerDisplay = document.getElementById("timer");
const scoreDisplay = document.getElementById("score");
const progressDisplay = document.getElementById("progress");
const progressBar = document.getElementById("progress-bar");
const answerInput = document.getElementById("answer-input");
const answerForm = document.getElementById("answer-form");
const answerList = document.getElementById("answer-list");
const feedback = document.getElementById("feedback");
const resultPanel = document.getElementById("result-panel");
const resultTitle = document.getElementById("result-title");
const resultMessage = document.getElementById("result-message");
const nextButton = document.getElementById("next-button");

// Additional sensible answers for broader topic questions.
const RELATED_ANSWERS = {
    "weather and seasons": [
        "rain",
        "rainy",
        "sun",
        "sunny",
        "sunshine",
        "storm",
        "stormy",
        "snow",
        "snowy",
        "wind",
        "windy",
        "cloud",
        "cloudy",
        "fog",
        "foggy",
        "temperature",
        "heatwave",
        "jacket",
        "coat",
        "umbrella",
        "boots",
        "scarf",
        "sunglasses",
        "thunder",
        "lightning",
        "hail",
        "frost",
        "ice",
        "rainbow"
    ]
};

function normaliseAnswer(answer) {
    return String(answer)
        .trim()
        .toLowerCase()
        .replace(/[.,!?']/g, "")
        .replace(/\s+/g, " ")
        .replace(/^to /, "");
}

function uniqueAnswers(entries) {
    return [
        ...new Set(
            entries
                .map(entry => normaliseAnswer(entry))
                .filter(answer => answer.length > 0)
        )
    ];
}

// Load the shared database.
async function loadDatabase() {

    try {

        const response = await fetch(DATABASE_URL);

        if (!response.ok) {
            throw new Error("Could not load the database.");
        }

        const database = await response.json();

        const allRecords = database.records;

        // Only selected-level vocabulary generates questions.
        const levelRecords = allRecords.filter(record =>
            record.level === SELECTED_LEVEL
        );

        categories = buildCategories(levelRecords, allRecords);

        if (categories.length === 0) {
            throw new Error("No suitable Name 5 categories found.");
        }

        console.log("Name 5 database loaded.");
        console.log("Question level:", SELECTED_LEVEL);
        console.log("Available categories:", categories.length);
        console.log(categories);

        startGame();

    } catch (error) {

        console.error("Name 5 database error:", error);

        categoryDisplay.textContent = "Database unavailable";

        feedback.textContent =
            "Could not load vocabulary. Check the database file.";

        feedback.style.color = "#F20B83";
    }
}

// Build questions from the selected level,
// but validate answers against all levels.
function buildCategories(levelRecords, allRecords) {

    const generatedCategories = [];

    function addCategory(name, questionEntries, acceptedEntries) {

        const questionAnswers = uniqueAnswers(questionEntries);
        const validAnswers = uniqueAnswers(acceptedEntries);

        if (questionAnswers.length >= MAX_ANSWERS) {

            generatedCategories.push({
                name: name,
                answers: validAnswers
            });
        }
    }

    // 1. Topic vocabulary.
    const levelVocabulary = levelRecords.filter(record =>
        record.category === "vocabulary"
    );

    const allVocabulary = allRecords.filter(record =>
        record.category === "vocabulary"
    );

    const topics = {};

    levelVocabulary.forEach(record => {

        if (!record.topic || !record.term) return;

        if (!topics[record.topic]) {
            topics[record.topic] = [];
        }

        topics[record.topic].push(record.term);
    });

    Object.entries(topics).forEach(([topic, questionEntries]) => {

        const allTopicEntries = allVocabulary
            .filter(record =>
                record.topic === topic
            )
            .map(record => record.term);

        const relatedEntries = RELATED_ANSWERS[
            topic.toLowerCase()
        ] || [];

        addCategory(
            "Name 5 things related to " + topic.toLowerCase(),
            questionEntries,
            [
                ...allTopicEntries,
                ...relatedEntries
            ]
        );
    });

    // 2. Verbs.
    const levelVerbs = levelVocabulary
        .filter(record =>
            (record.partOfSpeech || "").toLowerCase() === "verb"
        )
        .map(record => record.term);

    const allVerbs = allVocabulary
        .filter(record =>
            (record.partOfSpeech || "").toLowerCase() === "verb"
        )
        .map(record => record.term);

    addCategory("Name 5 verbs", levelVerbs, allVerbs);

    // 3. Adjectives.
    const levelAdjectives = levelVocabulary
        .filter(record =>
            (record.partOfSpeech || "").toLowerCase() === "adjective"
        )
        .map(record => record.term);

    const allAdjectives = allVocabulary
        .filter(record =>
            (record.partOfSpeech || "").toLowerCase() === "adjective"
        )
        .map(record => record.term);

    addCategory("Name 5 adjectives", levelAdjectives, allAdjectives);

    // 4. Collocations.
    const levelCollocations = levelRecords
        .filter(record => record.category === "collocation")
        .map(record => record.term);

    const allCollocations = allRecords
        .filter(record => record.category === "collocation")
        .map(record => record.term);

    addCategory(
        "Name 5 collocations",
        levelCollocations,
        allCollocations
    );

    // 5. Idioms.
    const levelIdioms = levelRecords
        .filter(record => record.category === "idiom")
        .map(record => record.term);

    const allIdioms = allRecords
        .filter(record => record.category === "idiom")
        .map(record => record.term);

    addCategory("Name 5 English idioms", levelIdioms, allIdioms);

    // 6. Phrasal verbs.
    const levelPhrasalVerbs = levelRecords
        .filter(record => record.category === "phrasalVerb")
        .map(record => record.term);

    const allPhrasalVerbs = allRecords
        .filter(record => record.category === "phrasalVerb")
        .map(record => record.term);

    addCategory(
        "Name 5 phrasal verbs",
        levelPhrasalVerbs,
        allPhrasalVerbs
    );

    // 7. Irregular verbs.
    const levelIrregularVerbs = levelRecords
        .filter(record =>
            record.category === "verbForm" &&
            String(record.details.irregular).toLowerCase() === "yes"
        )
        .map(record => record.term);

    const allIrregularVerbs = allRecords
        .filter(record =>
            record.category === "verbForm" &&
            String(record.details.irregular).toLowerCase() === "yes"
        )
        .map(record => record.term);

    addCategory(
        "Name 5 irregular verbs",
        levelIrregularVerbs,
        allIrregularVerbs
    );

    return generatedCategories;
}

function startGame() {

    if (categories.length === 0) return;

    clearInterval(timerInterval);

    let newIndex;

    do {
        newIndex = Math.floor(Math.random() * categories.length);
    } while (
        newIndex === previousCategory &&
        categories.length > 1
    );

    previousCategory = newIndex;
    currentCategory = categories[newIndex];

    acceptedAnswers = [];
    score = 0;
    timeLeft = STARTING_TIME;
    gameFinished = false;

    categoryDisplay.textContent = currentCategory.name;
    timerDisplay.textContent = timeLeft;
    timerDisplay.style.color = "";
    scoreDisplay.textContent = score;
    progressDisplay.textContent = "0/5";
    progressBar.style.width = "0%";

    answerList.innerHTML =
        '<span class="nf-empty">Your answers will appear here...</span>';

    feedback.textContent = "Your challenge starts now!";
    feedback.style.color = "#356B45";

    resultPanel.hidden = true;
    answerInput.disabled = false;
    answerInput.value = "";
    answerInput.placeholder = "Type an answer...";
    answerInput.focus();

    document.getElementById("submit-button").disabled = false;

    timerInterval = setInterval(updateTimer, 1000);
}

function updateTimer() {

    if (gameFinished) return;

    timeLeft--;
    timerDisplay.textContent = timeLeft;

    if (timeLeft <= 10) {
        timerDisplay.style.color = "#F20B83";
    }

    if (timeLeft <= 0) {
        finishGame(false);
    }
}

function submitAnswer(event) {

    event.preventDefault();

    if (gameFinished) return;

    const answer = normaliseAnswer(answerInput.value);

    if (!answer) return;

    if (acceptedAnswers.includes(answer)) {

        feedback.textContent = "You've already used that answer!";
        feedback.style.color = "#F20B83";
        answerInput.value = "";

        return;
    }

    if (!currentCategory.answers.includes(answer)) {

        feedback.textContent = "Not quite! Try another answer.";
        feedback.style.color = "#F20B83";
        answerInput.select();

        return;
    }

    acceptedAnswers.push(answer);

    const speedBonus = Math.floor(timeLeft / 5);
    const pointsEarned = 20 + speedBonus;

    score += pointsEarned;
    scoreDisplay.textContent = score;

    renderAnswers();

    feedback.textContent = "Correct! +" + pointsEarned + " points!";
    feedback.style.color = "#356B45";

    answerInput.value = "";

    if (acceptedAnswers.length === MAX_ANSWERS) {
        finishGame(true);
    }
}

function renderAnswers() {

    answerList.innerHTML = "";

    acceptedAnswers.forEach(answer => {

        const tag = document.createElement("span");

        tag.className = "nf-answer";
        tag.textContent = answer;

        answerList.appendChild(tag);
    });

    const count = acceptedAnswers.length;

    progressDisplay.textContent = count + "/5";

    document.getElementById("answer-count").textContent =
        count + " OF 5";

    progressBar.style.width =
        (count / MAX_ANSWERS * 100) + "%";
}

function finishGame(won) {

    gameFinished = true;

    clearInterval(timerInterval);

    answerInput.disabled = true;

    document.getElementById("submit-button").disabled = true;

    resultPanel.hidden = false;

    if (won) {

        resultTitle.textContent = "EXCELLENT! VICTORY!";

        resultMessage.textContent =
            "You found all five answers with " +
            timeLeft +
            " seconds remaining. Final score: " +
            score +
            " points.";

        feedback.textContent = "Challenge completed!";
        feedback.style.color = "#356B45";

    } else {

        resultTitle.textContent = "TIME'S UP!";

        resultMessage.textContent =
            "You found " +
            acceptedAnswers.length +
            " out of 5 answers. Final score: " +
            score +
            " points.";

        feedback.textContent = "The clock ran out!";
        feedback.style.color = "#F20B83";
    }
}

answerForm.addEventListener("submit", submitAnswer);

nextButton.addEventListener("click", startGame);

// Load the shared database and launch the challenge.
loadDatabase();
