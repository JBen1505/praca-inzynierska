import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';

export interface AuthUser {
  id: number;
  login: string;
  username: string;
  bio?: string;
}

@Injectable({
  providedIn: 'root',
})
export class Api {
  private http = inject(HttpClient);
  private apiUrl = 'https://platforma-backend-mvdq.onrender.com/api';

  currentUser = signal<AuthUser | null>(this.loadStoredUser());

  private loadStoredUser(): AuthUser | null {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  }

  private getHeaders() {
    const token = localStorage.getItem('token');
    return {
      headers: new HttpHeaders({
        Authorization: token ? `Bearer ${token}` : '',
      }),
    };
  }

  saveSession(token: string, user: AuthUser) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    this.currentUser.set(user);
  }

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.currentUser.set(null);
  }

  register(data: { login: string; username: string; password: string }) {
    return this.http.post<{ token: string; user: AuthUser }>(`${this.apiUrl}/auth/register`, data);
  }

  login(data: { login: string; password: string }) {
    return this.http.post<{ token: string; user: AuthUser }>(`${this.apiUrl}/auth/login`, data);
  }

  updateProfile(data: { username: string; bio: string }) {
    return this.http.patch<{ token: string; user: AuthUser }>(`${this.apiUrl}/profile`, data, this.getHeaders());
  }

  getUserProfile(userId: number) {
    return this.http.get<any>(`${this.apiUrl}/users/${userId}/profile`, this.getHeaders());
  }

  recordStudySession(data: {
    deckId: number;
    type: 'quiz' | 'flashcards';
    scorePercent: number;
    itemsCount: number;
    durationSeconds: number;
  }) {
    return this.http.post<any>(`${this.apiUrl}/sessions`, data, this.getHeaders());
  }

  getStatsOverview() {
    return this.http.get<any>(`${this.apiUrl}/stats/overview`, this.getHeaders());
  }

  getDecks() {
    return this.http.get<any[]>(`${this.apiUrl}/decks`, this.getHeaders());
  }

  addDeck(name: string) {
    return this.http.post(`${this.apiUrl}/decks`, { name }, this.getHeaders());
  }

  deleteDeck(deckId: number) {
    return this.http.delete(`${this.apiUrl}/decks/${deckId}`, this.getHeaders());
  }

  togglePublishDeck(deckId: number) {
    return this.http.patch(`${this.apiUrl}/decks/${deckId}/publish`, {}, this.getHeaders());
  }

  getPublicDecks() {
    return this.http.get<any[]>(`${this.apiUrl}/public/decks`, this.getHeaders());
  }

  clonePublicDeck(deckId: number) {
    return this.http.post(`${this.apiUrl}/public/decks/${deckId}/clone`, {}, this.getHeaders());
  }

  getFlashcards(deckId: number) {
    return this.http.get<any[]>(`${this.apiUrl}/decks/${deckId}/flashcards`, this.getHeaders());
  }

  addFlashcard(data: { front: string; back: string; deckId: number }) {
    return this.http.post(`${this.apiUrl}/flashcards`, data, this.getHeaders());
  }

  updateFlashcard(id: number, data: { front: string; back: string }) {
    return this.http.put(`${this.apiUrl}/flashcards/${id}`, data, this.getHeaders());
  }

  deleteFlashcard(id: number) {
    return this.http.delete(`${this.apiUrl}/flashcards/${id}`, this.getHeaders());
  }

  getQuestions(deckId: number) {
    return this.http.get<any[]>(`${this.apiUrl}/decks/${deckId}/questions`, this.getHeaders());
  }

  addQuestion(data: any) {
    return this.http.post(`${this.apiUrl}/questions`, data, this.getHeaders());
  }

  updateQuestion(id: number, data: any) {
    return this.http.put(`${this.apiUrl}/questions/${id}`, data, this.getHeaders());
  }

  deleteQuestion(id: number) {
    return this.http.delete(`${this.apiUrl}/questions/${id}`, this.getHeaders());
  }
}