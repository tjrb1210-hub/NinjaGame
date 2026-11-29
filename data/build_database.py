import json
from pathlib import Path
from collections import Counter

# Folder locations
BASE_FOLDER = Path(__file__).parent
SOURCE_FOLDER = BASE_FOLDER / "source"
OUTPUT_FILE = BASE_FOLDER / "game-database.json"

# Dataset configuration
DATASETS = [
    {
        "file": "english-vocabulary-by-topic.json",
        "category": "vocabulary",
        "term_field": "word"
    },
    {
        "file": "english-collocations.json",
        "category": "collocation",
        "term_field": "collocation"
    },
    {
        "file": "english-idioms.json",
        "category": "idiom",
        "term_field": "idiom"
    },
    {
        "file": "english-phrasal-verbs.json",
        "category": "phrasalVerb",
        "term_field": "phrasal_verb"
    },
    {
        "file": "commonly-confused-english-words.json",
        "category": "confusedWord",
        "term_field": "word"
    },
    {
        "file": "english-verb-forms.json",
        "category": "verbForm",
        "term_field": "verb"
    }
]

# Standard database
database = {
    "name": "NinjaGame Shared Language Database",
    "version": "1.0",
    "attribution": {
        "name": "EnglishCue",
        "url": "https://englishcue.app/datasets",
        "license": "CC BY 4.0",
        "license_url": "https://creativecommons.org/licenses/by/4.0/"
    },
    "categories": [
        "vocabulary",
        "collocation",
        "idiom",
        "phrasalVerb",
        "confusedWord",
        "verbForm"
    ],
    "records": []
}

# Count records by category and level
category_counts = Counter()
level_counts = Counter()

# Process each dataset
for dataset_info in DATASETS:

    filename = dataset_info["file"]
    category = dataset_info["category"]
    term_field = dataset_info["term_field"]

    filepath = SOURCE_FOLDER / filename

    print(f"\nProcessing: {filename}")

    if not filepath.exists():
        print("ERROR: File not found. Skipping.")
        continue

    with open(filepath, "r", encoding="utf-8") as file:
        source_data = json.load(file)

    records = source_data.get("data", [])

    for index, record in enumerate(records, start=1):

        # Main word or expression
        term = record.get(term_field, "")

        # Standardised fields
        new_record = {
            "id": f"{category}-{index:05d}",
            "category": category,
            "term": term,
            "level": record.get("level"),
            "meaning": record.get("meaning", ""),
            "example": record.get("example", ""),
            "topic": record.get("topic", record.get("group")),
            "partOfSpeech": record.get(
                "part_of_speech",
                record.get("kind", record.get("type"))
            ),
            "sourceDataset": filename,
            "sourceUrl": record.get("url", ""),
            "details": record
        }

        database["records"].append(new_record)

        category_counts[category] += 1
        level_counts[record.get("level", "Unknown")] += 1

    print(f"Added {len(records)} records.")

# Save combined database
with open(OUTPUT_FILE, "w", encoding="utf-8") as file:
    json.dump(
        database,
        file,
        indent=2,
        ensure_ascii=False
    )

# Final report
print("\n" + "=" * 55)
print("NINJAGAME DATABASE CREATED")
print("=" * 55)

print(f"\nTotal records: {len(database['records'])}")

print("\nRECORDS BY CATEGORY:")
for category, count in category_counts.items():
    print(f"  {category}: {count}")

print("\nRECORDS BY CEFR LEVEL:")
for level in ["A1", "A2", "B1", "B2", "C1"]:
    print(f"  {level}: {level_counts.get(level, 0)}")

print(f"\nSaved to: {OUTPUT_FILE}")
print("\nOriginal source files have not been modified.")
