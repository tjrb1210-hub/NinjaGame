import json
from pathlib import Path
from collections import Counter

# Folder containing the JSON datasets
DATA_FOLDER = Path(__file__).parent / "source"  

# Expected datasets
DATASETS = [
    "english-vocabulary-by-topic.json",
    "english-collocations.json",
    "english-idioms.json",
    "english-phrasal-verbs.json",
    "commonly-confused-english-words.json",
    "english-verb-forms.json"
]

LEVELS = ["A1", "A2", "B1", "B2", "C1"]

def inspect_dataset(filename):
    filepath = DATA_FOLDER / filename

    print("\n" + "=" * 65)
    print(f"DATASET: {filename}")
    print("=" * 65)

    if not filepath.exists():
        print("FILE NOT FOUND")
        return

    try:
        with open(filepath, "r", encoding="utf-8") as file:
            dataset = json.load(file)

        # Support both list-based and metadata-based JSON files
        if isinstance(dataset, dict):
            records = dataset.get("data", [])
            print(f"Dataset name: {dataset.get('name', 'Not specified')}")
            print(f"Licence: {dataset.get('license', 'Not specified')}")
            print(f"Source: {dataset.get('source', 'Not specified')}")
            print(f"Declared rows: {dataset.get('rows', 'Not specified')}")
        elif isinstance(dataset, list):
            records = dataset
        else:
            print("Unexpected JSON structure.")
            return

        print(f"Actual records: {len(records)}")

        if not records:
            print("No records found.")
            return

        # CEFR distribution
        levels = Counter(
            str(record.get("level", "Missing")).upper()
            for record in records
        )

        print("\nCEFR LEVELS:")
        for level in LEVELS:
            print(f"  {level}: {levels.get(level, 0)}")
        print(f"  Missing/other: {sum(v for k, v in levels.items() if k not in LEVELS)}")

        # Available fields
        all_fields = sorted({
            key
            for record in records
            if isinstance(record, dict)
            for key in record.keys()
        })

        print("\nFIELDS:")
        print(", ".join(all_fields))

        # Check missing values
        print("\nMISSING VALUES:")
        for field in all_fields:
            missing = sum(
                1 for record in records
                if not isinstance(record, dict)
                or field not in record
                or record[field] is None
                or record[field] == ""
            )
            if missing:
                print(f"  {field}: {missing} records")

        # Word class / part of speech
        pos_counts = Counter(
            str(record.get("part_of_speech",
                record.get("type", "Not specified")))
            for record in records
            if isinstance(record, dict)
        )

        if len(pos_counts) > 1 or (
            pos_counts and "Not specified" not in pos_counts
        ):
            print("\nWORD TYPES:")
            for pos, count in pos_counts.most_common():
                print(f"  {pos}: {count}")

        # Topics
        topics = Counter(
            record.get("topic", "Not specified")
            for record in records
            if isinstance(record, dict)
        )

        if len(topics) > 1 and "Not specified" not in topics:
            print(f"\nTOPICS: {len(topics)}")
            for topic, count in topics.most_common():
                print(f"  {topic}: {count}")

        # Duplicate words (preserve different meanings)
        word_counts = Counter(
            str(record.get("word", "")).strip().casefold()
            for record in records
            if isinstance(record, dict) and record.get("word")
        )

        duplicates = {
            word: count
            for word, count in word_counts.items()
            if count > 1
        }

        print(f"\nUNIQUE WORDS: {len(word_counts)}")
        print(f"DUPLICATE WORD FORMS: {len(duplicates)}")

        if duplicates:
            for word, count in list(duplicates.items())[:15]:
                print(f"  {word}: {count} entries")

        # Display one sample record
        print("\nSAMPLE RECORD:")
        print(json.dumps(records[0], indent=2, ensure_ascii=False))

    except json.JSONDecodeError as error:
        print(f"INVALID JSON: {error}")
    except Exception as error:
        print(f"ERROR: {error}")


def main():
    print("\nNINJAGAME DATASET INSPECTOR")
    print("Inspecting JSON files in:", DATA_FOLDER)

    for filename in DATASETS:
        inspect_dataset(filename)

    print("\n" + "=" * 65)
    print("INSPECTION COMPLETE")
    print("=" * 65)


if __name__ == "__main__":
    main()
