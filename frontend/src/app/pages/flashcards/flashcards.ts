import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api } from '../../services/api';

@Component({
  selector: 'app-flashcards',
  imports: [RouterLink],
  templateUrl: './flashcards.html',
  styleUrl: './flashcards.css'
})
export class Flashcards implements OnInit {
  private route = inject(ActivatedRoute);
  private api = inject(Api);

  private deckId = 0;
  private startedAt = 0;
  initialCount = signal(0);
  cards = signal<any[]>([]);
  currentIndex = signal(0);
  showAnswer = signal(false);
  finished = signal(false);
  loading = signal(true);

  ngOnInit() {
    this.deckId = Number(this.route.snapshot.paramMap.get('deckId'));
    this.api.getFlashcards(this.deckId).subscribe((data) => {
      this.cards.set(data);
      this.initialCount.set(data.length);
      this.startedAt = Date.now();
      this.loading.set(false);
    });
  }

  revealAnswer() {
    this.showAnswer.set(true);
  }

  rateCard(rating: 'again' | 'hard' | 'good' | 'easy') {
    const list = [...this.cards()];
    const currentCard = list[this.currentIndex()];

    if (rating === 'again') {
      list.push(currentCard);
      this.cards.set(list);
    }

    if (this.currentIndex() + 1 < list.length) {
      this.currentIndex.update((i) => i + 1);
      this.showAnswer.set(false);
    } else {
      this.finished.set(true);
      const durationSeconds = Math.max(1, Math.round((Date.now() - this.startedAt) / 1000));
      this.api.recordStudySession({
        deckId: this.deckId,
        type: 'flashcards',
        scorePercent: 100,
        itemsCount: this.initialCount(),
        durationSeconds
      }).subscribe();
    }
  }
}