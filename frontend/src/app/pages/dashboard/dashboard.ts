import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../../services/api';

@Component({
  selector: 'app-dashboard',
  imports: [FormsModule, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit {
  private api = inject(Api);

  decks = signal<any[]>([]);
  searchQuery = signal('');
  showCreateForm = signal(false);
  newDeckName = '';

  filteredDecks = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    if (!query) return this.decks();
    return this.decks().filter((deck) => deck.name.toLowerCase().includes(query));
  });

  ngOnInit() {
    this.loadDecks();
  }

  loadDecks() {
    this.api.getDecks().subscribe((data) => {
      this.decks.set(data);
    });
  }

  toggleCreateForm() {
    this.showCreateForm.update((v) => !v);
    this.newDeckName = '';
  }

  createDeck() {
    if (!this.newDeckName.trim()) return;

    this.api.addDeck(this.newDeckName.trim()).subscribe(() => {
      this.newDeckName = '';
      this.showCreateForm.set(false);
      this.loadDecks();
    });
  }

  togglePublish(deckId: number) {
    this.api.togglePublishDeck(deckId).subscribe(() => {
      this.loadDecks();
    });
  }

  removeDeck(deck: any) {
    if (!confirm(`Czy na pewno chcesz usunąć zestaw „${deck.name}”?`)) return;

    this.api.deleteDeck(deck.id).subscribe(() => {
      this.loadDecks();
    });
  }
}