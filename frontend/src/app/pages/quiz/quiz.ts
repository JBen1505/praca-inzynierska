import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api } from '../../services/api';

@Component({
  selector: 'app-quiz',
  imports: [RouterLink],
  templateUrl: './quiz.html',
  styleUrl: './quiz.css'
})
export class Quiz implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private api = inject(Api);

  private deckId = 0;
  questions = signal<any[]>([]);
  initialCount = signal(0);
  currentIndex = signal(0);
  selectedOption = signal<string | null>(null);
  seconds = signal(0);
  totalSeconds = signal(0);
  correctCount = signal(0);
  willRepeat = signal(false);
  finished = signal(false);
  loading = signal(true);
  benchmark = signal<any | null>(null);

  private timerId: any;

  ngOnInit() {
    this.deckId = Number(this.route.snapshot.paramMap.get('deckId'));
    this.api.getQuestions(this.deckId).subscribe((data) => {
      this.questions.set(data);
      this.initialCount.set(data.length);
      this.loading.set(false);
      if (data.length > 0) {
        this.startTimer();
      }
    });
  }

  ngOnDestroy() {
    this.stopTimer();
  }

  startTimer() {
    this.stopTimer();
    this.seconds.set(0);
    this.timerId = setInterval(() => {
      this.seconds.update((s) => s + 1);
      this.totalSeconds.update((t) => t + 1);
    }, 1000);
  }

  stopTimer() {
    if (this.timerId) {
      clearInterval(this.timerId);
    }
  }

  formattedTime() {
    const mins = Math.floor(this.seconds() / 60).toString().padStart(2, '0');
    const secs = (this.seconds() % 60).toString().padStart(2, '0');
    return `${mins}:${secs} s`;
  }

  selectOption(option: string) {
    if (this.selectedOption()) return;

    this.stopTimer();
    this.selectedOption.set(option);

    const list = [...this.questions()];
    const current = list[this.currentIndex()];
    const isCorrect = option === current.correctOption;
    const isSlow = this.seconds() > 15;

    if (isCorrect && !current.retried) {
      this.correctCount.update((c) => c + 1);
    }

    if ((!isCorrect || isSlow) && !current.retried) {
      list.push({ ...current, retried: true });
      this.questions.set(list);
      this.willRepeat.set(true);
    }
  }

  nextQuestion() {
    if (this.currentIndex() + 1 < this.questions().length) {
      this.currentIndex.update((i) => i + 1);
      this.selectedOption.set(null);
      this.willRepeat.set(false);
      this.startTimer();
    } else {
      this.finished.set(true);
      this.api.recordStudySession({
        deckId: this.deckId,
        type: 'quiz',
        scorePercent: this.scorePercent(),
        itemsCount: this.initialCount(),
        durationSeconds: this.totalSeconds()
      }).subscribe((res) => {
        this.benchmark.set(res.benchmark);
      });
    }
  }

  scorePercent() {
    if (this.initialCount() === 0) return 0;
    return Math.round((this.correctCount() / this.initialCount()) * 100);
  }
}