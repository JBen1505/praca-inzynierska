import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api } from '../../services/api';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login {
  private router = inject(Router);
  private api = inject(Api);

  mode = signal<'login' | 'register'>('login');
  login = '';
  username = '';
  password = '';
  error = signal('');

  switchMode(newMode: 'login' | 'register') {
    this.mode.set(newMode);
    this.error.set('');
  }

  submit() {
    if (!this.login.trim() || !this.password.trim()) {
      this.error.set('Wpisz login oraz hasło.');
      return;
    }

    if (this.mode() === 'register') {
      if (!this.username.trim()) {
        this.error.set('Podaj nazwę użytkownika.');
        return;
      }

      this.api.register({
        login: this.login.trim(),
        username: this.username.trim(),
        password: this.password
      }).subscribe({
        next: (res) => {
          this.api.saveSession(res.token, res.user);
          this.router.navigate(['/']);
        },
        error: (err) => {
          this.error.set(err.error?.error || 'Błąd podczas zakładania konta.');
        }
      });
    } else {
      this.api.login({
        login: this.login.trim(),
        password: this.password
      }).subscribe({
        next: (res) => {
          this.api.saveSession(res.token, res.user);
          this.router.navigate(['/']);
        },
        error: (err) => {
          this.error.set(err.error?.error || 'Nieprawidłowy login lub hasło.');
        }
      });
    }
  }
}