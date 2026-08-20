# AI Research Assistant

A professional AI-powered research assistant built for academic and enterprise-style demonstrations. The project combines a modern frontend, Flask backend, document upload, RAG-based question answering, summarization, and comparison workflows.

## Why this project is strong

- Implements a full-stack AI workflow with frontend and backend separation
- Uses RAG concepts: document ingestion, chunking, retrieval, and answer generation
- Supports optional OpenAI LLM integration for more natural responses
- Includes a Streamlit demo for quick presentation and experimentation
- Designed to be explained as a three-student MCA project with real-world relevance

## Project structure

- frontend/: React + Vite interface for auth, workspace, and AI actions
- backend/: Flask API with upload, chat, summarization, comparison, and RAG endpoints
- backend/services/: chunking, embedding, retrieval, PDF loading, and LLM/RAG pipeline logic
- backend/streamlit_app.py: lightweight Streamlit demo for showcasing the system

## Run the backend
  
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

The application extracts real PDF text with page metadata, stores indexed documents and embeddings in a local SQLite database, and falls back to the local auth store when MongoDB is not available. MongoDB remains supported through `MONGO_URI`.

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

The workspace is organized as an academic research platform. It includes document title search and selection, cross-paper questions over the selected literature, chunk-level paper/page citations, short and detailed paper summaries, comparison of 2-5 papers across methodology/results/limitations, methodology extraction, contradiction detection, research-gap detection, structured literature-review generation for 2-20 papers, figure/table and equation analysis signals, research idea generation, and a paper-to-concept knowledge graph.

## Run with Docker

```bash
docker compose up --build
```

Open `http://localhost:3000` after the containers start. The backend health endpoint is `http://localhost:5000/`.

## Run the Streamlit demo

```bash
cd backend
.venv\Scripts\activate
streamlit run streamlit_app.py
```

## Optional AI enhancement

Set an OpenAI API key in the backend environment as:

```bash
set OPENAI_API_KEY=your_key_here
```

If no key is available, the app gracefully falls back to a rule-based, context-grounded response.
