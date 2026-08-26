import { Module } from '@nestjs/common';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { RagController } from './rag.controller';
import { RagService } from './rag.service';

@Module({
  controllers: [ConversationsController, RagController],
  providers: [ConversationsService, RagService],
})
export class ConversationsModule {}
