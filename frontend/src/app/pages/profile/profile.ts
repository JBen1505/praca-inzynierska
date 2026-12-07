import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Api } from '../../services/api';

@Component({
  selector: 'app-profile',
  imports: [FormsModule],
  templateUrl: './profile.html',
  styleUrl: './profile.css'
})
export class Profile implements OnInit {
  private route = inject(ActivatedRoute);
  private api = inject(Api);

  profile = signal<any | null>(null);
  loading = signal(true);
  editing = signal(false);
  editUsername = '';
  editBio = '';
  message = signal('');
  errorMessage = signal('');

  ngOnInit() {
    this.route.paramMap.subscribe((params) => {
      const userId = Number(params.get('userId'));
      if (userId) {
        this.loadProfile(userId);
      }
    });
  }

  loadProfile(userId: number) {
    this.loading.set(true);
    this.editing.set(false);
    this.api.getUserProfile(userId).subscribe({
      next: (data) => {
        this.profile.set(data);
        this.editUsername = data.user.username;
        this.editBio = data.user.bio || '';
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      }
    });
  }

  formatDate(iso: string) {
    return new Date(iso).toLocaleDateString('pl-PL', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  saveProfile() {
    if (!this.editUsername.trim()) return;

    this.api.updateProfile({
      username: this.editUsername.trim(),
      bio: this.editBio.trim()
    }).subscribe({
      next: (res) => {
        this.api.saveSession(res.token, res.user);
        this.profile.update((p) => ({
          ...p,
          user: { ...p.user, username: res.user.username, bio: res.user.bio }
        }));
        this.editing.set(false);
        this.message.set('Profil został zaktualizowany.');
        setTimeout(() => this.message.set(''), 3000);
      },
      error: (err) => {
        this.errorMessage.set(err.error?.error || 'Nie udało się zapisać zmian.');
        setTimeout(() => this.errorMessage.set(''), 3000);
      }
    });
  }

  downloadDeck(deckId: number) {
    this.api.clonePublicDeck(deckId).subscribe({
      next: () => {
        this.profile.update((p) => ({
          ...p,
          publicDecks: p.publicDecks.map((d: any) =>
            d.id === deckId ? { ...d, alreadyDownloaded: true, downloadsCount: (d.downloadsCount || 0) + 1 } : d
          )
        }));
        this.message.set('Zestaw został pobrany do zakładki Moje talie!');
        setTimeout(() => this.message.set(''), 3500);
      },
      error: (err) => {
        this.errorMessage.set(err.error?.error || 'Nie udało się pobrać zestawu.');
        setTimeout(() => this.errorMessage.set(''), 3500);
      }
    });
  }
}