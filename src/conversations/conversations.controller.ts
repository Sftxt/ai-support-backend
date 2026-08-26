import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Logger,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ConversationsService } from './conversations.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { SendMessageDto } from './dto/send-message.dto';

@Controller('api/v1/conversations')
export class ConversationsController {
  private readonly logger = new Logger(ConversationsController.name);

  constructor(private readonly conversationsService: ConversationsService) {}

  /**
   * Get all conversations
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  async getConversations() {
    this.logger.log('Fetching all conversations');
    return {
      success: true,
      data: await this.conversationsService.getConversations(),
    };
  }

  /**
   * Create a new conversation
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createConversation(@Body() body: CreateConversationDto) {
    this.logger.log(`Creating conversation for customer: ${body.customerName}`);
    const conversation = await this.conversationsService.createConversation(body.customerName);
    return {
      success: true,
      data: conversation,
    };
  }

  /**
   * Get a specific conversation with all messages
   */
  @Get(':conversationId')
  @HttpCode(HttpStatus.OK)
  async getConversation(@Param('conversationId') conversationId: string) {
    this.logger.log(`Fetching conversation: ${conversationId}`);
    const conversation = await this.conversationsService.getConversation(conversationId);
    return {
      success: true,
      data: conversation,
    };
  }

  /**
   * Send message with RAG processing
   * Retrieves relevant context from knowledge base and generates AI response
   */
  @Post(':conversationId/messages')
  @HttpCode(HttpStatus.CREATED)
  async sendMessage(
    @Param('conversationId') conversationId: string,
    @Body() body: SendMessageDto,
  ) {
    this.logger.log(`Processing message for conversation: ${conversationId}`);

    // Use provided knowledge base or sample knowledge base
    const knowledgeBase = body.knowledgeBase || this.getSampleKnowledgeBase();

    const result = await this.conversationsService.processUserMessage(
      conversationId,
      body.message,
      knowledgeBase,
    );

    return {
      success: true,
      data: {
        message: result.message,
        sources: result.sources,
        sourceCount: result.sources.length,
      },
    };
  }

  /**
   * Update conversation name
   */
  @Put(':conversationId')
  @HttpCode(HttpStatus.OK)
  async updateConversation(
    @Param('conversationId') conversationId: string,
    @Body() body: { customerName: string },
  ) {
    this.logger.log(`Updating conversation: ${conversationId}`);
    await this.conversationsService.updateConversationName(conversationId, body.customerName);
    return {
      success: true,
      message: 'Conversation updated successfully',
    };
  }

  /**
   * Delete a conversation
   */
  @Delete(':conversationId')
  @HttpCode(HttpStatus.OK)
  async deleteConversation(@Param('conversationId') conversationId: string) {
    this.logger.log(`Deleting conversation: ${conversationId}`);
    await this.conversationsService.deleteConversation(conversationId);
    return {
      success: true,
      message: 'Conversation deleted successfully',
    };
  }

  /**
   * Get conversation history
   */
  @Get(':conversationId/history')
  @HttpCode(HttpStatus.OK)
  async getConversationHistory(@Param('conversationId') conversationId: string) {
    this.logger.log(`Fetching conversation history: ${conversationId}`);
    const history = await this.conversationsService.getConversationHistory(conversationId);
    return {
      success: true,
      data: history,
      messageCount: history.length,
    };
  }

  /**
   * Sample knowledge base for testing
   * In production, this should come from a database or external source
   */
  private getSampleKnowledgeBase() {
    return [
      {
        id: '1',
        content:
          'Our refund policy allows returns within 30 days of purchase for a full refund, no questions asked. Items must be in original condition.',
        embedding: this.generateRandomEmbedding(),
        metadata: { category: 'refunds', priority: 1 },
      },
      {
        id: '2',
        content:
          'We offer 24/7 customer support through email (support@company.com), live chat, and phone (1-800-555-0123). Response time is typically within 2 hours.',
        embedding: this.generateRandomEmbedding(),
        metadata: { category: 'support', priority: 1 },
      },
      {
        id: '3',
        content:
          'Shipping is free for orders over $50 and takes 3-5 business days for standard shipping. Express shipping (1-2 days) is available for $9.99.',
        embedding: this.generateRandomEmbedding(),
        metadata: { category: 'shipping', priority: 1 },
      },
      {
        id: '4',
        content:
          'We accept all major credit cards (Visa, Mastercard, American Express), PayPal, Apple Pay, and Google Pay for payment.',
        embedding: this.generateRandomEmbedding(),
        metadata: { category: 'payment', priority: 1 },
      },
      {
        id: '5',
        content:
          'All products come with a 1-year manufacturer warranty covering defects in materials and workmanship. Extended warranties are available for some items.',
        embedding: this.generateRandomEmbedding(),
        metadata: { category: 'warranty', priority: 1 },
      },
      {
        id: '6',
        content:
          'We offer a loyalty program where customers earn 1 point per dollar spent. Points can be redeemed for discounts on future purchases.',
        embedding: this.generateRandomEmbedding(),
        metadata: { category: 'loyalty', priority: 2 },
      },
      {
        id: '7',
        content:
          'Our products are made from eco-friendly materials and packaging. We are committed to sustainability and reducing our carbon footprint.',
        embedding: this.generateRandomEmbedding(),
        metadata: { category: 'sustainability', priority: 2 },
      },
      {
        id: '8',
        content:
          'For bulk orders (50+ items), please contact our sales team at sales@company.com for special pricing and arrangements.',
        embedding: this.generateRandomEmbedding(),
        metadata: { category: 'bulk-orders', priority: 2 },
      },
    ];
  }

  /**
   * Generate random embedding for demo
   * In production, these should be pre-computed using OpenAI embeddings
   */
  private generateRandomEmbedding(): number[] {
    return Array.from({ length: 1536 }, () => Math.random() - 0.5);
  }
}
