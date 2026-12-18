
import argparse
import fitz
from pathlib import Path

from app.knowledge import create_index, add_to_index, save_index


def chunks(text, size=1100, overlap=180):
    text = " ".join(text.split())
    step = size - overlap

    return [
        text[i:i + size]
        for i in range(0, len(text), step)
        if len(text[i:i + size]) > 80
    ]


def main():
    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--pdf",
        default="data/Medical_book.pdf",
        help="Path to the medical PDF"
    )

    args = parser.parse_args()
    pdf = Path(args.pdf)

    if not pdf.exists():
        raise SystemExit(f"PDF not found: {pdf}")

    print(f"Reading PDF: {pdf}")

    index, metadata = create_index()

    batch_texts = []
    batch_pages = []

    with fitz.open(pdf) as doc:
        total_pages = len(doc)

        for page_number, page in enumerate(doc, start=1):
            page_chunks = chunks(page.get_text())

            for content in page_chunks:
                batch_texts.append(content)
                batch_pages.append(page_number)

            if len(batch_texts) >= 50:
                add_to_index(
                    index,
                    metadata,
                    batch_texts,
                    batch_pages,
                    pdf.name
                )

                batch_texts = []
                batch_pages = []

            if page_number % 50 == 0:
                print(
                    f"Processed pages: {page_number}/{total_pages}",
                    flush=True
                )

        if batch_texts:
            add_to_index(
                index,
                metadata,
                batch_texts,
                batch_pages,
                pdf.name
            )

    save_index(index, metadata)

    print("\nIngestion completed successfully!")
    print(f"Total PDF pages: {total_pages}")
    print(f"Total indexed chunks: {index.ntotal}")
    print("FAISS index saved at: data/faiss_index")


if __name__ == "__main__":
    main()
