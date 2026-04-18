import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';

export interface GenerateTextRequest {
  messages: Array<{ role: string; content: string }>;
  temperature?: number;
  maxTokens?: number;
}

export interface GenerateTextResponse {
  content: string;
}

@Injectable({
  providedIn: 'root'
})
export class AIService {
  generateText(request: GenerateTextRequest): Observable<GenerateTextResponse> {
    // Placeholder implementation - replace with actual AI API integration
    const lastUserMessage = request.messages
      .filter(m => m.role === 'user')
      .pop();

    const response: GenerateTextResponse = {
      content: `AI response to: "${lastUserMessage?.content || 'no message'}"\n\nNote: This is a placeholder. Connect to your preferred AI API to enable actual text generation.`
    };

    return of(response).pipe(delay(500));
  }
}