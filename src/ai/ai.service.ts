import { Injectable, Logger } from '@nestjs/common';
import { OpenAI } from 'openai';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private openai: OpenAI;

  constructor(private configService: ConfigService) {
    this.openai = new OpenAI({
      apiKey: this.configService.get('OPENAI_API_KEY'),
    });
  }

  /**
   * Generate embeddings for text using OpenAI
   */
  async generateEmbedding(text: string): Promise<number[]> {
    try {
      this.logger.log(`Generating embedding for text: ${text.substring(0, 50)}...`);
      
      const response = await this.openai.embeddings.create({
        model: this.configService.get('OPENAI_EMBEDDING_MODEL') || 'text-embedding-3-small',
        input: text,
      });

      return response.data[0].embedding;
    } catch (error) {
      this.logger.error('Error generating embedding:', error);
      throw new Error('Failed to generate embedding');
    }
  }

  /**
   * Generate AI response using RAG context
   */
  async generateResponse(
    userMessage: string,
    context: string[],
    conversationHistory?: Array<{ role: string; content: string }>,
  ): Promise<string> {
    try {
      this.logger.log('Generating AI response with RAG context');

      // Build the system prompt with context
      const systemPrompt = `You are an AI support assistant. Use the following context to answer user questions:

Context:
${context.map((c, i) => `${i + 1}. ${c}`).join('\n')}

Provide helpful, accurate, and concise responses based on the context provided. If the context doesn't contain relevant information, say so clearly.`;

      // Prepare messages
      const messages = [
        ...(conversationHistory || []),
        { role: 'user', content: userMessage },
      ];

      const response = await this.openai.chat.completions.create({
        model: this.configService.get('OPENAI_CHAT_MODEL') || 'gpt-4o-mini',
        messages: messages as any,
        system: systemPrompt,
        temperature: 0.7,
        max_tokens: 1000,
      });

      const aiResponse = response.choices[0].message.content;
      this.logger.log('AI response generated successfully');
      return aiResponse || 'Unable to generate response';
    } catch (error) {
      this.logger.error('Error generating AI response:', error);
      throw new Error('Failed to generate AI response');
    }
  }

  /**
   * Check if OpenAI API is accessible
   */
  async testConnection(): Promise<boolean> {
    try {
      await this.openai.models.list();
      this.logger.log('OpenAI connection successful');
      return true;
    } catch (error) {
      this.logger.error('OpenAI connection failed:', error);
      return false;
    }
  }
}
