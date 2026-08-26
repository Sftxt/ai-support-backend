import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class ConversationsService {
  constructor(private readonly database: DatabaseService) {}

  async getConversations() {
    const result = await this.database.query(
      `SELECT c.id, c.customer_name AS "customerName",
              COALESCE(m.question, '') AS "lastMessage"
       FROM conversations c
       LEFT JOIN LATERAL (
         SELECT question FROM messages
         WHERE conversation_id = c.id
         ORDER BY created_at DESC LIMIT 1
       ) m ON true
       ORDER BY c.updated_at DESC, c.id DESC`,
    );
    return result.rows;
  }

  async createConversation(customerName: string) {
    const result = await this.database.query(
      `INSERT INTO conversations (customer_name)
       VALUES ($1)
       RETURNING id, customer_name AS "customerName", created_at AS "createdAt"`,
      [customerName],
    );
    return result.rows[0];
  }
}
