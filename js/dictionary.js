const DICTIONARY_URL = "data/source/words_dictionary.json";

window.GameDictionary = (() => {

    let words = new Set();
    let loadingPromise = null;

    async function load() {

        if (loadingPromise) {
            return loadingPromise;
        }

        loadingPromise = (async () => {

            const response = await fetch(DICTIONARY_URL);

            if (!response.ok) {
                throw new Error("Could not load English dictionary.");
            }

            const dictionary = await response.json();

            words = new Set(
                Object.keys(dictionary).map(word =>
                    word.toLowerCase()
                )
            );

            console.log("English dictionary loaded.");
            console.log("Available words:", words.size);

            return words.size;

        })();

        try {
            return await loadingPromise;
        } catch (error) {
            loadingPromise = null;
            console.error("Dictionary error:", error);
            throw error;
        }
    }

    function isValidWord(word) {
        return words.has(
            String(word).trim().toLowerCase()
        );
    }

    function getWordCount() {
        return words.size;
    }

    function getWords() {
        return words;
    }

    return {
        load,
        isValidWord,
        getWordCount,
        getWords
    };

})();