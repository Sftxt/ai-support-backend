import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { AiService } from '../ai/ai.service';

export interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: string[];
  timestamp: Date;
}

export interface Conversation {
  id: string;
  customerName: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
}

export interface KnowledgeBase {
  id: string;
  content: string;
  embedding: number[];
  metadata?: Record<string, any>;
}

@Injectable()
export class ConversationsService {
  private readonly logger = new Logger(ConversationsService.name);
  private conversationsCache: Map<string, Conversation> = new Map();

  constructor(
    private readonly database: DatabaseService,
    private readonly aiService: AiService,
  ) {}

  /**
   * Get all conversations
   */
  async getConversations() {
    try {
      const result = await this.database.query(
        `SELECT c.id, c.customer_name AS "customerName",
                COALESCE(m.question, '') AS "lastMessage",
                c.created_at AS "createdAt",
                c.updated_at AS "updatedAt"
         FROM conversations c
         LEFT JOIN LATERAL (
           SELECT question FROM messages
           WHERE conversation_id = c.id
           ORDER BY created_at DESC LIMIT 1
         ) m ON true
         ORDER BY c.updated_at DESC, c.id DESC`,
      );
      return result.rows;
    } catch (error) {
      this.logger.error('Error fetching conversations:', error);
      throw error;
    }
  }

  /**
   * Create a new conversation
   */
  async createConversation(customerName: string) {
    if (!customerName || customerName.trim().length === 0) {
      throw new BadRequestException('Customer name cannot be empty');
    }

    try {
      const result = await this.database.query(
        `INSERT INTO conversations (customer_name)
         VALUES ($1)
         RETURNING id, customer_name AS "customerName", created_at AS "createdAt", updated_at AS "updatedAt"`,
        [customerName.trim()],
      );

      const conversation = result.rows[0];
      this.logger.log(`Conversation created: ${conversation.id} for customer: ${customerName}`);
      return conversation;
    } catch (error) {
      this.logger.error('Error creating conversation:', error);
      throw error;
    }
  }

  /**
   * Get a specific conversation with all messages
   */
  async getConversation(conversationId: string): Promise<Conversation> {
    if (!conversationId) {
      throw new BadRequestException('Conversation ID is required');
    }

    // Check cache first
    if (this.conversationsCache.has(conversationId)) {
      return this.conversationsCache.get(conversationId)!;
    }

    try {
      const result = await this.database.query(
        `SELECT id, customer_name AS "customerName", created_at AS "createdAt", updated_at AS "updatedAt"
         FROM conversations
         WHERE id = $1`,
        [conversationId],
      );

      if (result.rows.length === 0) {
        throw new NotFoundException(`Conversation not found: ${conversationId}`);
      }

      const conversation = result.rows[0];

      // Fetch messages
      const messagesResult = await this.database.query(
        `SELECT id, conversation_id AS "conversationId", role, question AS "content", created_at AS "timestamp"
         FROM messages
         WHERE conversation_id = $1
         ORDER BY created_at ASC`,
        [conversationId],
      );

      const fullConversation: Conversation = {
        id: conversation.id,
        customerName: conversation.customerName,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
        messages: messagesResult.rows,
      };

      // Cache it
      this.conversationsCache.set(conversationId, fullConversation);
      return fullConversation;
    } catch (error) {
      this.logger.error(`Error fetching conversation ${conversationId}:`, error);
      throw error;
    }
  }

  /**
   * Add a message to a conversation
   */
  async addMessage(
    conversationId: string,
    role: 'user' | 'assistant',
    content: string,
    sources?: string[],
  ): Promise<Message> {
    if (!conversationId || !content) {
      throw new BadRequestException('Conversation ID and content are required');
    }

    try {
      const result = await this.database.query(
        `INSERT INTO messages (conversation_id, role, question, sources)
         VALUES ($1, $2, $3, $4)
         RETURNING id, conversation_id AS "conversationId", role, question AS "content", 
                   sources, created_at AS "timestamp"`,
        [conversationId, role, content, JSON.stringify(sources || [])],
      );

      if (result.rows.length === 0) {
        throw new Error('Failed to insert message');
      }

      const message = result.rows[0];
      
      // Invalidate cache
      this.conversationsCache.delete(conversationId);
      
      this.logger.debug(`Message added: ${role} - ${content.substring(0, 50)}...`);
      return message;
    } catch (error) {
      this.logger.error(`Error adding message to conversation ${conversationId}:`, error);
      throw error;
    }
  }

  /**
   * Get conversation history formatted for AI
   */
  async getConversationHistory(
    conversationId: string,
  ): Promise<Array<{ role: 'user' | 'assistant'; content: string }>> {
    try {
      const conversation = await this.getConversation(conversationId);
      return conversation.messages.map((msg) => ({
        role: msg.role,
        content: msg.content,
      }));
    } catch (error) {
      this.logger.error(`Error fetching conversation history for ${conversationId}:`, error);
      throw error;
    }
  }

  /**
   * Process user message with RAG pipeline
   */
  async processUserMessage(
    conversationId: string,
    userMessage: string,
    knowledgeBase: KnowledgeBase[],
  ): Promise<{ message: Message; sources: string[] }> {
    if (!conversationId || !userMessage) {
      throw new BadRequestException('Conversation ID and user message are required');
    }

    try {
      this.logger.log(`Processing message for conversation: ${conversationId}`);

      // Step 1: Add user message to conversation
      await this.addMessage(conversationId, 'user', userMessage);

      // Step 2: Generate embedding for user message
      const queryEmbedding = await this.aiService.generateEmbedding(userMessage);

      // Step 3: Find relevant documents using vector similarity
      const relevantDocs = this.retrieveRelevantDocuments(
        queryEmbedding,
        knowledgeBase,
        5, // top K results
      );

      const sourcesContent = relevantDocs.map(doc => doc.content);

      // Step 4: Get conversation history
      const history = await this.getConversationHistory(conversationId);
      // Remove the last user message we just added
      const historyWithoutLatest = history.slice(0, -1);

      // Step 5: Generate AI response using RAG
      const aiResponse = await this.aiService.generateResponse(
        userMessage,
        sourcesContent,
        historyWithoutLatest,
      );

      // Step 6: Add AI response to conversation
      const assistantMessage = await this.addMessage(
        conversationId,
        'assistant',
        aiResponse,
        sourcesContent,
      );

      this.logger.log(`Message processed successfully. Retrieved ${sourcesContent.length} relevant sources.`);
      return {
        message: assistantMessage,
        sources: sourcesContent,
      };
    } catch (error) {
      this.logger.error(`Error processing message for conversation ${conversationId}:`, error);
      throw error;
    }
  }

  /**
   * Retrieve relevant documents using cosine similarity
   */
  private retrieveRelevantDocuments(
    queryEmbedding: number[],
    knowledgeBase: KnowledgeBase[],
    topK: number = 5,
  ): KnowledgeBase[] {
    try {
      const similarities = knowledgeBase.map((doc) => ({
        ...doc,
        score: this.aiService.cosineSimilarity(queryEmbedding, doc.embedding),
      }));

      return similarities
        .sort((a, b) => b.score - a.score)
        .slice(0, topK)
        .filter(doc => doc.score > 0.3); // Filter by minimum similarity threshold
    } catch (error) {
      this.logger.error('Error retrieving documents:', error);
      throw error;
    }
  }

  /**
   * Delete a conversation
   */
  async deleteConversation(conversationId: string): Promise<void> {
    try {
      await this.database.query(
        `DELETE FROM messages WHERE conversation_id = $1`,
        [conversationId],
      );

      const result = await this.database.query(
        `DELETE FROM conversations WHERE id = $1 RETURNING id`,
        [conversationId],
      );

      if (result.rows.length === 0) {
        throw new NotFoundException(`Conversation not found: ${conversationId}`);
      }

      this.conversationsCache.delete(conversationId);
      this.logger.log(`Conversation deleted: ${conversationId}`);
    } catch (error) {
      this.logger.error(`Error deleting conversation ${conversationId}:`, error);
      throw error;
    }
  }

  /**
   * Update conversation name
   */
  async updateConversationName(conversationId: string, customerName: string): Promise<void> {
    try {
      const result = await this.database.query(
        `UPDATE conversations SET customer_name = $1, updated_at = NOW()
         WHERE id = $2 RETURNING id`,
        [customerName, conversationId],
      );

      if (result.rows.length === 0) {
        throw new NotFoundException(`Conversation not found: ${conversationId}`);
      }

      this.conversationsCache.delete(conversationId);
      this.logger.log(`Conversation updated: ${conversationId}`);
    } catch (error) {
      this.logger.error(`Error updating conversation ${conversationId}:`, error);
      throw error;
    }
  }
}
