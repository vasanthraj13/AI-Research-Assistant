# Research-Assistant — AI Research Assistant (FastAPI + Hybrid RAG)

A full-stack Retrieval-Augmented Generation (RAG) system built with **Python (FastAPI)** and **React (Vite + Tailwind)** using a clean white developer UI.

## Project Explanation

1. **Problem:** Standard AI chatbots often guess or give wrong answers because they don't have access to private or domain-specific documents.
2. **How it works:** A Retrieval-Augmented Generation (RAG) system in Python. It breaks large documents into smart overlapping chunks, stores them as searchable vectors alongside metadata, finds the exact matching paragraphs for a user's question, and tells the LLM to answer **only** from those facts.
3. **Why this tech:** **FastAPI** handles multiple user requests asynchronously at the same time without blocking.
4. **Hardest challenge:** Bad chunk sizes caused the AI to miss important context across paragraphs. Fixed by using overlapping chunk windows (`600` tokens with `80`-token overlap) and adding a **cross-encoder re-ranking** step so the best facts always reach the AI first.
5. **Security & Scale:** Strict prompt rules instruct the AI to say `"I don't know"` instead of guessing, and frequent queries are **cached (LRU)** to cut response time and API costs.

## Exact End-to-End Architecture Flow

### 1. Ingestion Pipeline (Offline)
- **Load & Clean:** Parses PDFs/TXT documents, stripping repeated headers, footers, page numbers, and broken line wraps.
- **Chunking:** Splits text into **500–800 token chunks** (default `600` tokens) with **10–15% overlap** (`80` tokens) so sentences split at a boundary don't lose meaning.
- **Embedding:** Converts each chunk into a dense numerical vector and stores it in SQLite alongside metadata (`source_file`, `page_number`, `section`).

### 2. Retrieval & Generation Pipeline (Online via FastAPI)
- User asks a question -> converted into a query vector.
- **Hybrid Search:** Combines **Vector Search** (semantic meaning) + **BM25 Keyword Search** (exact acronyms, IDs, or technical terms) to fetch the **top 15 candidate chunks**.
- **Cross-Encoder Re-Ranking:** Scores those 15 candidate chunks against the exact question and keeps only the **top 3–5 highest-relevance chunks**.
- **Grounded Generation:** Sends those top chunks to the LLM with strict system instructions and returns the answer with exact page citations.

## Run Locally

### Backend (FastAPI)
```bash
cd backend
.venv\Scripts\activate
pip install -r requirements.txt
python app.py
```
Backend runs at `http://localhost:5000` (interactive API docs at `http://localhost:5000/docs`).

### Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:3000`.

## Deploy Online

The frontend is a static site and can be deployed to GitHub Pages. The FastAPI backend must run separately:

1. In GitHub repository **Settings → Pages**, set the source to **GitHub Actions**.
2. In Render, create a **Blueprint** from this repository using `render.yaml`. Set `MONGO_URI` to a MongoDB connection string and `OPENAI_API_KEY` to an OpenAI API key in Render's environment settings. Do not commit these secrets.
3. In the GitHub repository, open **Settings → Secrets and variables → Actions → Variables** and add `VITE_API_URL` with the backend base URL, such as `https://ai-research-assistant-api-vasanthraj13.onrender.com`. The Pages workflow uses this variable when building the frontend.
4. Push to `main` or manually run the **Deploy frontend to GitHub Pages** workflow.

Render's free service uses ephemeral storage. Uploaded documents and SQLite data may be lost when the service restarts; use persistent storage before relying on it for important data. GitHub Pages alone cannot run the backend.

### Tests
```bash
backend\.venv\Scripts\python.exe -m pytest backend\tests
```
