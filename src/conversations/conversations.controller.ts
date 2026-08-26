import { Body, Controller, Get, Post } from '@nestjs/common';
import { ConversationsService } from './conversations.service';
import { CreateConversationDto } from './dto/create-conversation.dto';

@Controller('conversations')
export class ConversationsController {
  constructor(
    private readonly conversationsService: ConversationsService,
  ) {}

  @Get()
  getConversations() {
    return this.conversationsService.getConversations();
  }

  @Post()
  createConversation(@Body() body: CreateConversationDto) {
    return this.conversationsService.createConversation(body.customerName);
  }
}
