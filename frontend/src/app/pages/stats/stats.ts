import { Component, AfterViewInit, ViewChild, ElementRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../../services/api';
import Chart from 'chart.js/auto';

@Component({
  selector: 'app-stats',
  imports: [RouterLink],
  templateUrl: './stats.html',
  styleUrl: './stats.css'
})
export class Stats implements AfterViewInit {
  private api = inject(Api);

  @ViewChild('activityChart') activityChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('subjectChart') subjectChartRef!: ElementRef<HTMLCanvasElement>;

  overview = signal<any | null>(null);
  private activityChart: Chart | null = null;
  private subjectChart: Chart | null = null;

  ngAfterViewInit() {
    this.api.getStatsOverview().subscribe((data) => {
      this.overview.set(data);
      this.renderActivityChart(data.dailyActivity);
      this.renderSubjectChart(data.deckBreakdown);
    });
  }

  renderActivityChart(days: any[]) {
    if (!this.activityChartRef) return;
    if (this.activityChart) {
      this.activityChart.destroy();
    }

    this.activityChart = new Chart(this.activityChartRef.nativeElement, {
      type: 'line',
      data: {
        labels: days.map((d) => d.label),
        datasets: [
          {
            label: 'Przerobione pytania i fiszki',
            data: days.map((d) => d.itemsCount),
            borderColor: '#198754',
            backgroundColor: 'rgba(25, 135, 84, 0.15)',
            fill: true,
            tension: 0.3
          }
        ]
      },
      options: {
        responsive: true,
        scales: {
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1 }
          }
        }
      }
    });
  }

  renderSubjectChart(decks: any[]) {
    if (!this.subjectChartRef) return;
    if (this.subjectChart) {
      this.subjectChart.destroy();
    }

    const labels = decks.length > 0 ? decks.map((d) => d.name) : ['Brak przedmiotów'];
    const flashcardsData = decks.length > 0 ? decks.map((d) => d.flashcardsCount) : [0];
    const questionsData = decks.length > 0 ? decks.map((d) => d.questionsCount) : [0];

    this.subjectChart = new Chart(this.subjectChartRef.nativeElement, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Liczba fiszek',
            data: flashcardsData,
            backgroundColor: '#0d6efd',
            borderRadius: 6
          },
          {
            label: 'Pytania quizowe',
            data: questionsData,
            backgroundColor: '#fd7e14',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        scales: {
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1 }
          }
        }
      }
    });
  }
}