import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { CreateDocumentDto } from './dto/create-document.dto';
import { DatabaseService } from '../database/database.service';

interface RetrievedChunk {
  title: string;
  content: string;
  source: string | null;
  distance: number;
}

@Injectable()
export class RagService {
  private readonly openai: OpenAI | null;

  constructor(
    private readonly config: ConfigService,
    private readonly database: DatabaseService,
  ) {
    const apiKey = this.config.get<string>('OPENAI_API_KEY');
    this.openai = apiKey ? new OpenAI({ apiKey }) : null;
  }

  async indexDocument(document: CreateDocumentDto) {
    const openai = this.requireOpenAi();
    this.requireDatabase();

    const chunks = this.chunk(document.content);
    const embeddings = await Promise.all(
      chunks.map((chunk) => this.embed(openai, chunk)),
    );
    const client = await this.database.connect();

    try {
      await client.query('BEGIN');
      for (let index = 0; index < chunks.length; index += 1) {
        await client.query(
          `INSERT INTO knowledge_chunks (title, content, source, embedding)
           VALUES ($1, $2, $3, $4::vector)`,
          [document.title, chunks[index], document.source ?? null, `[${embeddings[index].join(',')}]`],
        );
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    return { title: document.title, chunksIndexed: chunks.length };
  }

  async answer(question: string, conversationId: string) {
    const openai = this.requireOpenAi();
    this.requireDatabase();
    const questionEmbedding = await this.embed(openai, question);
    const result = await this.database.query<RetrievedChunk>(
      `SELECT title, content, source,
              embedding <=> $1::vector AS distance
       FROM knowledge_chunks
       ORDER BY embedding <=> $1::vector
       LIMIT 5`,
      [`[${questionEmbedding.join(',')}]`],
    );
    const context = result.rows
      .map((chunk, index) => `[${index + 1}] ${chunk.title}\n${chunk.content}`)
      .join('\n\n');
    const completion = await openai.chat.completions.create({
      model: this.config.get<string>('OPENAI_CHAT_MODEL') ?? 'gpt-4o-mini',
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content:
            'You are a customer support assistant. Answer only from the supplied sources. If the sources do not answer the question, say you do not have enough information and suggest contacting support. Cite sources like [1].',
        },
        { role: 'user', content: `Sources:\n${context || '(No matching sources found)'}\n\nQuestion: ${question}` },
      ],
    });

    const response = {
      answer: completion.choices[0]?.message.content ?? 'I could not generate an answer.',
      sources: result.rows.map(({ title, source, distance }) => ({ title, source, distance })),
    };

    await this.database.query(
      `INSERT INTO messages (conversation_id, question, answer)
       VALUES ($1, $2, $3)`,
      [conversationId, question, response.answer],
    );
    await this.database.query(
      'UPDATE conversations SET updated_at = NOW() WHERE id = $1',
      [conversationId],
    );

    return response;
  }

  private async embed(openai: OpenAI, text: string) {
    const response = await openai.embeddings.create({
      model: this.config.get<string>('OPENAI_EMBEDDING_MODEL') ?? 'text-embedding-3-small',
      input: text,
    });
    return response.data[0].embedding;
  }

  private chunk(content: string, size = 1200) {
    const words = content.trim().split(/\s+/);
    const chunks: string[] = [];
    for (let index = 0; index < words.length; index += size) {
      chunks.push(words.slice(index, index + size).join(' '));
    }
    return chunks.filter(Boolean);
  }

  private requireOpenAi() {
    if (!this.openai) {
      throw new ServiceUnavailableException('OPENAI_API_KEY is not configured');
    }
    return this.openai;
  }

  private requireDatabase() {
    if (!this.config.get<string>('DATABASE_URL')) {
      throw new ServiceUnavailableException('DATABASE_URL is not configured');
    }
  }
}
