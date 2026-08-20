import streamlit as st

st.set_page_config(page_title='AI Research Assistant', page_icon='🤖', layout='wide')

st.title('AI Research Assistant Demo')
st.write('A retrieval-augmented AI assistant for research documents, summaries, and comparisons.')

query = st.text_input('Ask a question about your research material')
context = st.text_area('Paste document context here')

if st.button('Run RAG'):
    if not query or not context:
        st.warning('Please provide both a question and context.')
    else:
        from services.chunking import chunk_text
        from services.retriever import retrieve
        from services.llm import generate_answer

        chunks = chunk_text(context, size=600)
        docs = retrieve('\n'.join(chunks), query)
        answer = generate_answer(query, docs)

        st.success('RAG pipeline completed')
        st.write(answer)
        st.caption(f'Chunks used: {len(chunks)}')
