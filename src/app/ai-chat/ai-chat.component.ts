import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Observable, Subject, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, catchError } from 'rxjs/operators';
import { AIService, GenerateTextResponse } from './ai-chat.service';

@Component({
  selector: 'app-ai-chat',
  imports: [CommonModule, RouterModule, ReactiveFormsModule],
  templateUrl: './ai-chat.component.html',
  styleUrl: './ai-chat.component.scss',
  standalone: true
})
export class AIChatComponent implements OnInit, OnDestroy {
  chatForm: FormGroup;
  messages: Array<{role: string, content: string}> = [];
  isGenerating = false;
  hasError = false;
  errorMessage = '';
  promptTemplates = [
    { name: 'Creative Writing', value: 'Write a short story about a time traveler who discovers a hidden civilization.' },
    { name: 'Code Generation', value: 'Create a Python function that sorts an array using quicksort algorithm.' },
    { name: 'Problem Solving', value: 'Explain how to solve the traveling salesman problem efficiently.' },
    { name: 'Poetry', value: 'Write a haiku about the beauty of nature.' },
    { name: 'Business', value: 'Create a business plan for a sustainable coffee shop.' },
    { name: 'Education', value: 'Explain quantum mechanics in simple terms for beginners.' }
  ];

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private aiService: AIService
  ) {
    this.chatForm = this.fb.group({
      message: ['', Validators.required],
      systemPrompt: ['You are a helpful AI assistant. Be creative, accurate, and engaging.'],
      temperature: [0.7],
      maxTokens: [1000]
    });
  }

  ngOnInit(): void {
    this.loadHistory();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.saveHistory();
  }

  sendMessage(): void {
    const message = this.chatForm.get('message')?.value.trim();
    if (!message) return;

    this.addMessage('user', message);
    this.chatForm.get('message')?.reset();

    this.isGenerating = true;
    this.hasError = false;

    this.aiService.generateText({
      messages: this.messages,
      temperature: this.chatForm.get('temperature')?.value,
      maxTokens: this.chatForm.get('maxTokens')?.value
    }).pipe(
      catchError(error => {
        this.hasError = true;
        this.errorMessage = error.message || 'An error occurred while generating text.';
        return of(null);
      })
    ).subscribe((response: GenerateTextResponse | null) => {
      this.isGenerating = false;
      if (response) {
        this.addMessage('assistant', response.content);
        this.saveHistory();
      }
    });
  }

  addMessage(role: string, content: string): void {
    this.messages.push({ role, content });
  }

  loadHistory(): void {
    const saved = localStorage.getItem('aiChatHistory');
    if (saved) {
      this.messages = JSON.parse(saved);
    }
  }

  saveHistory(): void {
    localStorage.setItem('aiChatHistory', JSON.stringify(this.messages));
  }

  clearHistory(): void {
    this.messages = [];
    localStorage.removeItem('aiChatHistory');
  }

  useTemplate(template: string): void {
    this.chatForm.get('message')?.setValue(template);
  }

  get hasMessages(): boolean {
    return this.messages.length > 0;
  }
}