-- Create conversations table
CREATE TABLE IF NOT EXISTS conversations (
    id SERIAL PRIMARY KEY,
    customer_name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create messages table with vector embeddings
CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    conversation_id INT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant')),
    question TEXT NOT NULL,
    sources JSONB,
    embedding vector(1536),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);

-- Create knowledge base table
CREATE TABLE IF NOT EXISTS knowledge_base (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    category VARCHAR(100),
    embedding vector(1536) NOT NULL,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better performance
CREATE INDEX idx_conversations_created_at ON conversations(created_at DESC);
CREATE INDEX idx_conversations_updated_at ON conversations(updated_at DESC);
CREATE INDEX idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX idx_messages_created_at ON messages(created_at DESC);
CREATE INDEX idx_knowledge_base_category ON knowledge_base(category);
CREATE INDEX idx_knowledge_base_embedding ON knowledge_base USING ivfflat (embedding vector_cosine_ops);

-- Create vector search function
CREATE OR REPLACE FUNCTION search_similar_documents(
    query_embedding vector,
    similarity_threshold float DEFAULT 0.3,
    limit_results int DEFAULT 5
)
RETURNS TABLE(id int, title varchar, content text, similarity float) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        kb.id,
        kb.title,
        kb.content,
        (kb.embedding <=> query_embedding) * -1 as similarity
    FROM knowledge_base kb
    WHERE (kb.embedding <=> query_embedding) * -1 > similarity_threshold
    ORDER BY kb.embedding <=> query_embedding
    LIMIT limit_results;
END;
$$ LANGUAGE plpgsql;

-- Insert sample data
INSERT INTO conversations (customer_name) VALUES
    ('John Doe'),
    ('Jane Smith'),
    ('Bob Johnson')
ON CONFLICT DO NOTHING;

INSERT INTO knowledge_base (title, content, category, embedding, metadata) VALUES
    (
        'Refund Policy',
        'Our refund policy allows returns within 30 days of purchase for a full refund, no questions asked. Items must be in original condition.',
        'policies',
        '[0.1, 0.2, 0.3, 0.4, 0.5]'::vector,
        '{"priority": 1, "type": "policy"}'::jsonb
    ),
    (
        'Shipping Information',
        'Shipping is free for orders over $50 and takes 3-5 business days for standard shipping. Express shipping (1-2 days) is available for $9.99.',
        'shipping',
        '[0.2, 0.3, 0.4, 0.5, 0.6]'::vector,
        '{"priority": 1, "type": "shipping"}'::jsonb
    ),
    (
        'Payment Methods',
        'We accept all major credit cards (Visa, Mastercard, American Express), PayPal, Apple Pay, and Google Pay for payment.',
        'payment',
        '[0.3, 0.4, 0.5, 0.6, 0.7]'::vector,
        '{"priority": 1, "type": "payment"}'::jsonb
    ),
    (
        'Customer Support',
        'We offer 24/7 customer support through email (support@company.com), live chat, and phone (1-800-555-0123). Response time is typically within 2 hours.',
        'support',
        '[0.4, 0.5, 0.6, 0.7, 0.8]'::vector,
        '{"priority": 1, "type": "support"}'::jsonb
    ),
    (
        'Warranty Coverage',
        'All products come with a 1-year manufacturer warranty covering defects in materials and workmanship. Extended warranties are available for some items.',
        'warranty',
        '[0.5, 0.6, 0.7, 0.8, 0.9]'::vector,
        '{"priority": 1, "type": "warranty"}'::jsonb
    )
ON CONFLICT DO NOTHING;
