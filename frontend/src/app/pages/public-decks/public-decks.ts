import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../../services/api';

@Component({
  selector: 'app-public-decks',
  imports: [FormsModule, RouterLink],
  templateUrl: './public-decks.html',
  styleUrl: './public-decks.css'
})
export class PublicDecks implements OnInit {
  private api = inject(Api);

  publicDecks = signal<any[]>([]);
  searchQuery = signal('');
  message = signal('');
  errorMessage = signal('');

  filteredPublicDecks = computed(() => {
    const query = this.searchQuery().toLowerCase().trim();
    if (!query) return this.publicDecks();
    return this.publicDecks().filter(
      (deck) =>
        deck.name.toLowerCase().includes(query) ||
        deck.authorUsername.toLowerCase().includes(query)
    );
  });

  ngOnInit() {
    this.loadPublicDecks();
  }

  loadPublicDecks() {
    this.api.getPublicDecks().subscribe((data) => {
      this.publicDecks.set(data);
    });
  }

  downloadDeck(deckId: number) {
    this.api.clonePublicDeck(deckId).subscribe({
      next: () => {
        this.publicDecks.update((list) =>
          list.map((d) =>
            d.id === deckId ? { ...d, alreadyDownloaded: true, downloadsCount: (d.downloadsCount || 0) + 1 } : d
          )
        );
        this.message.set('Zestaw został pobrany i dodany do zakładki Moje talie!');
        setTimeout(() => this.message.set(''), 3500);
      },
      error: (err) => {
        this.errorMessage.set(err.error?.error || 'Nie udało się pobrać zestawu.');
        setTimeout(() => this.errorMessage.set(''), 3500);
      }
    });
  }
}