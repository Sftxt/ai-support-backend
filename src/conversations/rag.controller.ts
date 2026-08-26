import { Body, Controller, Param, Post } from '@nestjs/common';
import { AskQuestionDto } from './dto/ask-question.dto';
import { CreateDocumentDto } from './dto/create-document.dto';
import { RagService } from './rag.service';

@Controller()
export class RagController {
  constructor(private readonly ragService: RagService) {}

  @Post('knowledge/documents')
  indexDocument(@Body() document: CreateDocumentDto) {
    return this.ragService.indexDocument(document);
  }

  @Post('conversations/:id/messages')
  answer(@Param('id') conversationId: string, @Body() body: AskQuestionDto) {
    return this.ragService.answer(body.question, conversationId).then((response) => ({
      conversationId,
      ...response,
    }));
  }
}
