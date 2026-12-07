import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Api } from '../../services/api';

@Component({
  selector: 'app-editor',
  imports: [FormsModule],
  templateUrl: './editor.html',
  styleUrl: './editor.css'
})
export class Editor implements OnInit {
  private api = inject(Api);
  private route = inject(ActivatedRoute);

  decks = signal<any[]>([]);
  flashcards = signal<any[]>([]);
  questions = signal<any[]>([]);

  selectedDeckId = 0;
  mode = signal<'flashcard' | 'quiz'>('flashcard');
  message = signal('');

  editingFlashcardId = signal<number | null>(null);
  editingQuestionId = signal<number | null>(null);

  front = '';
  back = '';

  question = '';
  optionA = '';
  optionB = '';
  optionC = '';
  optionD = '';
  correctOption = 'A';

  ngOnInit() {
    const queryDeckId = Number(this.route.snapshot.queryParamMap.get('deckId'));

    this.api.getDecks().subscribe((data) => {
      this.decks.set(data);
      if (data.length > 0) {
        const exists = data.some((d) => d.id === queryDeckId);
        this.selectedDeckId = exists ? queryDeckId : data[0].id;
        this.loadDeckItems();
      }
    });
  }

  onDeckChange(deckId: number) {
    this.selectedDeckId = Number(deckId);
    this.cancelEdit();
    this.loadDeckItems();
  }

  switchMode(newMode: 'flashcard' | 'quiz') {
    this.mode.set(newMode);
    this.cancelEdit();
  }

  loadDeckItems() {
    if (!this.selectedDeckId) return;

    this.api.getFlashcards(this.selectedDeckId).subscribe((cards) => {
      this.flashcards.set(cards);
    });

    this.api.getQuestions(this.selectedDeckId).subscribe((items) => {
      this.questions.set(items);
    });
  }

  startEditFlashcard(card: any) {
    this.editingFlashcardId.set(card.id);
    this.front = card.front;
    this.back = card.back;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  startEditQuestion(item: any) {
    this.editingQuestionId.set(item.id);
    this.question = item.question;
    this.optionA = item.optionA;
    this.optionB = item.optionB;
    this.optionC = item.optionC;
    this.optionD = item.optionD;
    this.correctOption = item.correctOption;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelEdit() {
    this.editingFlashcardId.set(null);
    this.editingQuestionId.set(null);
    this.front = '';
    this.back = '';
    this.question = '';
    this.optionA = '';
    this.optionB = '';
    this.optionC = '';
    this.optionD = '';
    this.correctOption = 'A';
  }

  saveFlashcard() {
    if (!this.selectedDeckId || !this.front.trim() || !this.back.trim()) return;

    const editId = this.editingFlashcardId();
    if (editId) {
      this.api.updateFlashcard(editId, {
        front: this.front.trim(),
        back: this.back.trim()
      }).subscribe(() => {
        this.cancelEdit();
        this.loadDeckItems();
        this.showSuccess('Zmiany w fiszce zostały zapisane!');
      });
    } else {
      this.api.addFlashcard({
        front: this.front.trim(),
        back: this.back.trim(),
        deckId: Number(this.selectedDeckId)
      }).subscribe(() => {
        this.cancelEdit();
        this.loadDeckItems();
        this.showSuccess('Fiszka została zapisana w bazie!');
      });
    }
  }

  removeFlashcard(id: number) {
    if (!confirm('Usunąć tę fiszkę?')) return;

    this.api.deleteFlashcard(id).subscribe(() => {
      if (this.editingFlashcardId() === id) {
        this.cancelEdit();
      }
      this.loadDeckItems();
      this.showSuccess('Fiszka została usunięta.');
    });
  }

  saveQuestion() {
    if (
      !this.selectedDeckId ||
      !this.question.trim() ||
      !this.optionA.trim() ||
      !this.optionB.trim() ||
      !this.optionC.trim() ||
      !this.optionD.trim()
    ) {
      return;
    }

    const payload = {
      question: this.question.trim(),
      optionA: this.optionA.trim(),
      optionB: this.optionB.trim(),
      optionC: this.optionC.trim(),
      optionD: this.optionD.trim(),
      correctOption: this.correctOption
    };

    const editId = this.editingQuestionId();
    if (editId) {
      this.api.updateQuestion(editId, payload).subscribe(() => {
        this.cancelEdit();
        this.loadDeckItems();
        this.showSuccess('Zmiany w pytaniu zostały zapisane!');
      });
    } else {
      this.api.addQuestion({
        ...payload,
        deckId: Number(this.selectedDeckId)
      }).subscribe(() => {
        this.cancelEdit();
        this.loadDeckItems();
        this.showSuccess('Pytanie quizowe zostało zapisane w bazie!');
      });
    }
  }

  removeQuestion(id: number) {
    if (!confirm('Usunąć to pytanie quizowe?')) return;

    this.api.deleteQuestion(id).subscribe(() => {
      if (this.editingQuestionId() === id) {
        this.cancelEdit();
      }
      this.loadDeckItems();
      this.showSuccess('Pytanie zostało usunięte.');
    });
  }

  private showSuccess(text: string) {
    this.message.set(text);
    setTimeout(() => this.message.set(''), 3000);
  }
}